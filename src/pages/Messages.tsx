import { useMemo, useState } from 'react'
import { SendHorizonal, Phone } from 'lucide-react'
import { Card, PageHeader, Chip, Avatar } from '../components/ui'
import { threads, customerById } from '../data/mock'

const CHANNEL_TONE = { WhatsApp: 'green', SMS: 'blue', 'In-app': 'gold' } as const

export default function Messages() {
  const [selId, setSelId] = useState(threads[0].id)
  const [draft, setDraft] = useState('')
  const [extra, setExtra] = useState<Record<string, { text: string; at: string }[]>>({})

  const sel = threads.find((t) => t.id === selId)!
  const c = customerById(sel.customerId)
  const messages = useMemo(
    () => [
      ...sel.messages,
      ...(extra[selId] ?? []).map((m) => ({ from: 'shop' as const, text: m.text, at: m.at })),
    ],
    [sel, extra, selId],
  )

  function send() {
    const text = draft.trim()
    if (!text) return
    setExtra((prev) => ({
      ...prev,
      [selId]: [...(prev[selId] ?? []), { text, at: '2026-07-16 ' + new Date().toTimeString().slice(0, 5) }],
    }))
    setDraft('')
  }

  return (
    <div>
      <PageHeader
        title="Messages"
        subtitle={`${threads.reduce((s, t) => s + t.unread, 0)} unread across ${threads.length} conversations`}
      />

      <div className="grid lg:grid-cols-3 gap-5 items-start">
        {/* Thread list */}
        <Card className="overflow-hidden animate-slide-up">
          <div className="divide-y divide-cream-200 max-h-[640px] overflow-y-auto">
            {threads.map((t) => {
              const tc = customerById(t.customerId)
              const last = t.messages[t.messages.length - 1]
              return (
                <button
                  key={t.id}
                  onClick={() => setSelId(t.id)}
                  className={`w-full flex items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                    t.id === selId ? 'bg-forest-50/70' : 'hover:bg-cream-50'
                  }`}
                  aria-pressed={t.id === selId}
                >
                  <Avatar name={tc.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink truncate">{tc.name}</p>
                      <span className="text-[10px] text-ink-faint tabular shrink-0">{last.at.slice(11)}</span>
                    </div>
                    <p className="text-xs text-ink-mute truncate mt-0.5">
                      {last.from === 'shop' ? 'You: ' : ''}{last.text}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <Chip tone={CHANNEL_TONE[t.channel]}>{t.channel}</Chip>
                      {t.unread > 0 && (
                        <span className="text-[10px] font-bold bg-gold-400 text-forest-900 rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                          {t.unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </Card>

        {/* Conversation */}
        <Card className="lg:col-span-2 flex flex-col h-[640px] animate-slide-up overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-3.5 border-b border-cream-200 bg-cream-50">
            <Avatar name={c.name} size={38} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">{c.name}</p>
              <p className="text-[11px] text-ink-mute">{c.phone} · via {sel.channel}</p>
            </div>
            <button className="btn-ghost !px-3 !py-2" aria-label={`Call ${c.name}`}>
              <Phone size={14} aria-hidden /> Call
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.from === 'shop' ? 'justify-end' : 'justify-start'} animate-scale-in`}>
                <div
                  className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.from === 'shop'
                      ? 'text-cream-50 rounded-br-md'
                      : 'bg-white border border-cream-200 text-ink rounded-bl-md shadow-card'
                  }`}
                  style={
                    m.from === 'shop'
                      ? {
                          background: 'linear-gradient(145deg, #14603C, #0A3D2A)',
                          boxShadow: 'inset 0 1px 0 rgba(115,176,148,0.35), 0 2px 6px rgba(10,61,42,0.25)',
                        }
                      : undefined
                  }
                >
                  <p>{m.text}</p>
                  <p className={`text-[10px] mt-1 tabular ${m.from === 'shop' ? 'text-forest-200/70' : 'text-ink-faint'}`}>
                    {m.at.slice(11)}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="px-4 py-3.5 border-t border-cream-200 bg-cream-50">
            <div className="flex items-center gap-2.5">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && send()}
                placeholder={`Message ${c.name.split(' ')[0]}…`}
                className="inset-well flex-1 px-4 py-2.5 text-sm bg-white placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-gold-400/60 rounded-xl"
                aria-label="Message text"
              />
              <button onClick={send} className="btn-gold gold-sheen !px-3.5" aria-label="Send message">
                <SendHorizonal size={16} aria-hidden />
              </button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
