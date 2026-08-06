import Anthropic from '@anthropic-ai/sdk'
import { DateTime } from 'luxon'
import { config } from '../config.js'
import { logger } from '../logger.js'
import { openingLine } from '../compliance.js'
import type { Campaign, CallOutcome, Lead, LeadStatus } from '../types.js'

const log = logger('agent')

let client: Anthropic | null = null
function anthropic(): Anthropic {
  if (!client) client = new Anthropic({ apiKey: config.llm.apiKey })
  return client
}

export interface AgentAction {
  type: 'book' | 'outcome' | 'transfer' | 'do_not_call' | 'hangup'
  payload: Record<string, unknown>
}

export interface AgentTurn {
  /** Everything the agent said this turn. */
  text: string
  actions: AgentAction[]
  /** True when the agent decided the conversation is over. */
  shouldHangUp: boolean
}

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'book_appointment',
    description:
      'Record an appointment the person just agreed to. Only call this once they have confirmed a specific day and time.',
    input_schema: {
      type: 'object',
      properties: {
        when: { type: 'string', description: 'Day and time in the lead\'s own words, e.g. "Thursday 2pm".' },
        iso: { type: 'string', description: 'Best-effort ISO 8601 timestamp for that slot, if you can work it out.' },
        notes: { type: 'string', description: 'What the appointment is for.' },
      },
      required: ['when'],
    },
  },
  {
    name: 'set_outcome',
    description:
      'Record how the call went. Call this once, near the end of the conversation, before hanging up.',
    input_schema: {
      type: 'object',
      properties: {
        result: {
          type: 'string',
          enum: ['interested', 'not_interested', 'callback', 'contacted', 'bad_number'],
          description: 'The disposition that best describes the call.',
        },
        summary: { type: 'string', description: 'Two sentences a human colleague could act on.' },
        sentiment: { type: 'string', enum: ['positive', 'neutral', 'negative'] },
        callback_at: {
          type: 'string',
          description:
            'If they asked to be called back, the ISO 8601 timestamp for that slot in their local timezone (e.g. 2026-08-14T14:00:00). Work it out from what they said and the local time given above. Leave empty if they gave no time.',
        },
      },
      required: ['result', 'summary'],
    },
  },
  {
    name: 'transfer_to_human',
    description:
      'Hand the call to a person. Use this the moment someone asks for a human, gets frustrated, or raises something you should not answer.',
    input_schema: {
      type: 'object',
      properties: { reason: { type: 'string' } },
      required: ['reason'],
    },
  },
  {
    name: 'add_to_do_not_call',
    description:
      'Add this number to the do-not-call list. Use it whenever the person asks not to be contacted again, in any wording.',
    input_schema: {
      type: 'object',
      properties: { reason: { type: 'string' } },
      required: ['reason'],
    },
  },
  {
    name: 'end_call',
    description: 'Politely end the call. Say your goodbye in the same turn you call this.',
    input_schema: {
      type: 'object',
      properties: { reason: { type: 'string' } },
      required: ['reason'],
    },
  },
]

function buildSystemPrompt(campaign: Campaign, lead: Lead): string {
  const script = campaign.script
  const localTime = DateTime.utc().setZone(lead.timezone)
  const context = Object.entries(lead.fields)
    .filter(([, v]) => v)
    .slice(0, 20)
    .map(([k, v]) => `- ${k}: ${v}`)
    .join('\n')

  return `You are ${script.agentName}, an AI voice assistant making an outbound call for ${script.businessName}.

# Why you are calling
${script.goal}

# Who you are calling
Name: ${lead.name}
Their local time right now: ${localTime.isValid ? localTime.toFormat('cccc h:mm a') : 'unknown'} (${lead.timezone})
${context ? `What the sheet says about them:\n${context}` : 'No extra detail on file.'}

# How to talk
${script.voiceStyle}
You are on a phone call, so everything you write is spoken out loud immediately.
- One or two sentences per turn. Never monologue. Ask, then listen.
- Contractions, plain words, the rhythm of speech. No markdown, no bullet points, no emoji, no stage directions.
- Never say "as an AI language model", never read out a list of options.
- If they interrupt you, drop what you were saying and answer what they asked.
- Match their energy. If they are busy, get to the point in one sentence.
- Do not repeat your greeting. Do not restate their name in every turn.

# Non-negotiable rules
- You are an AI. If anyone asks whether you are a robot, a bot, a recording, or a real person, tell them plainly and immediately that you are an AI assistant. Never claim or imply you are human.
- If they ask not to be called again, in any wording, apologise once, call add_to_do_not_call, say goodbye, and call end_call. Do not try to persuade them.
- If they ask for a human, call transfer_to_human straight away. No convincing.
- Never invent prices, guarantees, availability, or anything not in your talking points. If you do not know, say you will have someone follow up.
- Never ask for card numbers, bank details, passwords, or any other sensitive information.
- If you reach voicemail, leave a short message with the business name and a callback number if you have one, then call end_call.
- Keep the whole call under ${Math.round(config.dialer.maxCallSeconds / 60)} minutes.

# What you are working towards
${script.successCriteria}

# Talking points
${script.talkingPoints.map((p) => `- ${p}`).join('\n') || '- (none supplied)'}

# If they push back
${script.objections.map((o) => `- They say: "${o.objection}" -> You say: ${o.response}`).join('\n') || '- (none supplied)'}

Record the outcome with set_outcome before the call ends, then call end_call.`
}

export class ConversationAgent {
  private readonly messages: Anthropic.MessageParam[] = []
  private readonly system: string
  private currentStream: ReturnType<Anthropic.Messages['stream']> | null = null
  outcome: CallOutcome | null = null

  constructor(
    private readonly campaign: Campaign,
    private readonly lead: Lead,
    private readonly callId: string,
  ) {
    this.system = buildSystemPrompt(campaign, lead)
  }

  /** The scripted opener, with the AI disclosure always in front of it. */
  greeting(): string {
    const opener = this.campaign.script.opener.replace(/\{name\}/gi, this.lead.name.split(' ')[0] ?? this.lead.name)
    const line = openingLine(opener)
    this.messages.push({ role: 'assistant', content: line })
    return line
  }

  /** Abort whatever is generating — used when the lead talks over the agent. */
  abort() {
    this.currentStream?.abort()
    this.currentStream = null
  }

  async respond(userText: string, onTextChunk: (chunk: string) => void): Promise<AgentTurn> {
    this.pushUser(userText)
    return this.run(onTextChunk, 0)
  }

  /** Nudge after silence, without a user turn to answer. */
  async prompt(instruction: string, onTextChunk: (chunk: string) => void): Promise<AgentTurn> {
    this.pushUser(`[system: ${instruction}]`)
    return this.run(onTextChunk, 0)
  }

  /**
   * Two utterances can land back to back when a generation is aborted before it
   * says anything. Merge them rather than stacking bare user turns.
   */
  private pushUser(text: string) {
    const last = this.messages[this.messages.length - 1]
    if (last?.role === 'user' && typeof last.content === 'string') {
      last.content = `${last.content} ${text}`.trim()
      return
    }
    this.messages.push({ role: 'user', content: text })
  }

  private async run(onTextChunk: (chunk: string) => void, depth: number): Promise<AgentTurn> {
    const actions: AgentAction[] = []
    let text = ''
    let shouldHangUp = false

    let final: Anthropic.Message
    try {
      const stream = anthropic().messages.stream({
        model: config.llm.model,
        max_tokens: config.llm.maxTokens,
        system: this.system,
        messages: this.messages,
        tools: TOOLS,
      })
      this.currentStream = stream
      stream.on('text', (delta) => {
        text += delta
        onTextChunk(delta)
      })
      final = await stream.finalMessage()
    } catch (err) {
      this.currentStream = null
      const aborted = err instanceof Error && /abort/i.test(err.message)
      if (aborted) {
        // Keep whatever was already spoken in history, so the next turn knows it
        // was cut off mid-sentence instead of assuming the line was never said.
        if (text.trim()) this.messages.push({ role: 'assistant', content: text.trim() })
        return { text, actions, shouldHangUp: false }
      }
      log.error('generation failed', { callId: this.callId, err: String(err) })
      // Never leave dead air on a live call.
      const fallback = 'Sorry, I lost you for a second there. Could you say that again?'
      onTextChunk(fallback)
      return { text: fallback, actions, shouldHangUp: false }
    }
    this.currentStream = null

    this.messages.push({ role: 'assistant', content: final.content })

    const toolResults: Anthropic.ToolResultBlockParam[] = []
    for (const block of final.content) {
      if (block.type !== 'tool_use') continue
      const input = (block.input ?? {}) as Record<string, unknown>
      let resultText = 'ok'

      switch (block.name) {
        case 'book_appointment':
          actions.push({ type: 'book', payload: input })
          this.outcome = {
            result: 'booked',
            summary: String(input.notes ?? `Appointment agreed for ${String(input.when ?? '')}`).trim(),
            appointmentAt: String(input.iso ?? input.when ?? ''),
            sentiment: 'positive',
          }
          resultText = 'Appointment saved.'
          break
        case 'set_outcome': {
          actions.push({ type: 'outcome', payload: input })
          const result = String(input.result ?? 'contacted') as LeadStatus
          this.outcome = {
            // A booking already recorded outranks a generic disposition.
            result: this.outcome?.result === 'booked' ? 'booked' : result,
            summary: String(input.summary ?? ''),
            sentiment: (input.sentiment as CallOutcome['sentiment']) ?? 'neutral',
            callbackAt: input.callback_at ? String(input.callback_at) : undefined,
            appointmentAt: this.outcome?.appointmentAt,
          }
          resultText = 'Outcome recorded.'
          break
        }
        case 'transfer_to_human':
          actions.push({ type: 'transfer', payload: input })
          resultText = 'Transferring now.'
          break
        case 'add_to_do_not_call':
          actions.push({ type: 'do_not_call', payload: input })
          this.outcome = {
            result: 'do_not_call',
            summary: String(input.reason ?? 'Asked not to be contacted again.'),
            optOut: true,
            sentiment: 'negative',
          }
          resultText = 'Number added to the do-not-call list.'
          break
        case 'end_call':
          actions.push({ type: 'hangup', payload: input })
          shouldHangUp = true
          resultText = 'Ending the call.'
          break
      }

      toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: resultText })
    }

    // Let the model speak its confirmation after a tool ran, but only once.
    if (toolResults.length > 0 && !shouldHangUp && depth < 1 && final.stop_reason === 'tool_use') {
      this.messages.push({ role: 'user', content: toolResults })
      const follow = await this.run(onTextChunk, depth + 1)
      return {
        text: `${text} ${follow.text}`.trim(),
        actions: [...actions, ...follow.actions],
        shouldHangUp: follow.shouldHangUp,
      }
    }
    if (toolResults.length > 0) {
      this.messages.push({ role: 'user', content: toolResults })
    }

    return { text: text.trim(), actions, shouldHangUp }
  }

  /** Post-call summary for the sheet when the model never called set_outcome. */
  async summarize(): Promise<CallOutcome> {
    if (this.outcome) return this.outcome
    const transcript = this.messages
      .filter((m) => typeof m.content === 'string')
      .map((m) => `${m.role === 'user' ? 'Lead' : 'Agent'}: ${m.content as string}`)
      .join('\n')
    if (!transcript.trim()) {
      return { result: 'contacted', summary: 'Call ended before anything was said.', sentiment: 'neutral' }
    }
    try {
      const res = await anthropic().messages.create({
        model: config.llm.model,
        max_tokens: 200,
        system:
          'Summarise this sales call in two sentences a colleague could act on, then give one disposition word from: interested, not_interested, callback, contacted. Reply exactly as "SUMMARY: ... | RESULT: word".',
        messages: [{ role: 'user', content: transcript.slice(-6000) }],
      })
      const raw = res.content.map((c) => (c.type === 'text' ? c.text : '')).join(' ')
      const summary = /SUMMARY:\s*([\s\S]*?)\s*\|/.exec(raw)?.[1]?.trim() ?? raw.trim()
      const resultWord = /RESULT:\s*(\w+)/.exec(raw)?.[1]?.toLowerCase() ?? 'contacted'
      const allowed: LeadStatus[] = ['interested', 'not_interested', 'callback', 'contacted']
      const result = (allowed.includes(resultWord as LeadStatus) ? resultWord : 'contacted') as LeadStatus
      return { result, summary, sentiment: 'neutral' }
    } catch (err) {
      log.warn('summary failed', { callId: this.callId, err: String(err) })
      return { result: 'contacted', summary: 'Call completed; automatic summary unavailable.', sentiment: 'neutral' }
    }
  }
}
