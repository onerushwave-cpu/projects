import { useState } from 'react'
import { SendHorizonal, Phone, Plus, MessageSquare } from 'lucide-react'
import { Card, PageHeader, Chip, Avatar, EmptyState } from '../components/ui'
import { NewThreadModal } from '../components/forms'
import { useStore } from '../lib/store'
import { telLink } from '../lib/format'

const CHANNEL_TONE = { WhatsApp: 'green', SMS: 'blue', 'In-app': 'silver' } as const

export default function Messages() {
  const { data, customerById, sendMessage } = useStore()
  const [selId, setSelId] = useState<string | null>(data.threads[0]?.id ?? null)
  const [draft, setDraft] = useState('')
  const [showNew, setShowNew] = useState(false)

  const sel = data.threads.find((t) => t.id === selId) ?? data.threads[0] ?? null
  const c = sel ? customerById(sel.customerId) : undefined

  function send() {
    const text = draft.trim()
    if (!text || !sel) return
    sendMessage(sel.id, text)
    setDraft('')
  }

  if (data.threads.length === 0) {
    return (
      <div>
        <PageHeader
          title="Messages"
          subtitle="Keep every customer conversation in one place"
          actions={<button className="btn-primary sheen" onClick={() => setShowNew(true)}><Plus size={15} aria-hidden /> New conversation</button>}
        />
        <Card className="animate-slide-up">
          <EmptyState title="No conversations yet" body="Start a WhatsApp, SMS, or in-app thread with any customer on file." />
          <div className="text-center pb-10 -mt-6">
            <button className="btn-primary sheen" onClick={() => setShowNew(true)}>
              <MessageSquare size={14} aria-hidden /> Start a conversation
            </button>
          </div>
        </Card>
        {showNew && <NewThreadModal onClose={() => setShowNew(false)} onCreated={setSelId} />}
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Messages"
        subtitle={`${data.threads.reduce((s, t) => s + t.unread, 0)} unread across ${data.threads.length} conversation${data.threads.length === 1 ? '' : 's'}`}
        actions={<button className="btn-primary sheen" onClick={() => setShowNew(true)}><Plus size={15} aria-hidden /> New</button>}
      />

      <div className="grid lg:grid-cols-3 gap-5 items-start">
        {/* Thread list */}
        <Card className="overflow-hidden animate-slide-up">
          <div className="divide-y divide-ice-200 max-h-[640px] overflow-y-auto">
            {data.threads.map((t) => {
              const tc = customerById(t.customerId)
              const last = t.messages[t.messages.length - 1]
              return (
                <button
                  key={t.id}
                  onClick={() => setSelId(t.id)}
                  className={`w-full flex items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                    t.id === sel?.id ? 'bg-azure-50/70' : 'hover:bg-ice-50'
                  }`}
                  aria-pressed={t.id === sel?.id}
                >
                  {tc && <Avatar name={tc.name} size={40} />}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink truncate">{tc?.name}</p>
                      <span className="text-[10px] text-ink-faint tabular shrink-0">{last.at.slice(11)}</span>
                    </div>
                    <p className="text-xs text-ink-mute truncate mt-0.5">
                      {last.from === 'shop' ? 'You: ' : ''}{last.text}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <Chip tone={CHANNEL_TONE[t.channel]}>{t.channel}</Chip>
                      {t.unread > 0 && (
                        <span className="text-[10px] font-bold bg-azure-500 text-white rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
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
        {sel && (
          <Card className="lg:col-span-2 flex flex-col h-[640px] animate-slide-up overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-3.5 border-b border-ice-200 bg-ice-50">
              {c && <Avatar name={c.name} size={38} />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{c?.name}</p>
                <p className="text-[11px] text-ink-mute">{c?.phone ? `${c.phone} · ` : ''}via {sel.channel}</p>
              </div>
              {c?.phone ? (
                <a href={telLink(c.phone)} className="btn-ghost !px-3 !py-2" aria-label={`Call ${c.name}`}>
                  <Phone size={14} aria-hidden /> Call
                </a>
              ) : null}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {sel.messages.map((m, i) => (
                <div key={i} className={`flex ${m.from === 'shop' ? 'justify-end' : 'justify-start'} animate-scale-in`}>
                  <div
                    className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      m.from === 'shop'
                        ? 'text-ice-50 rounded-br-md'
                        : 'bg-white border border-ice-200 text-ink rounded-bl-md shadow-card'
                    }`}
                    style={
                      m.from === 'shop'
                        ? {
                            background: 'linear-gradient(145deg, #2E77D0, #1F5FB2)',
                            boxShadow: 'inset 0 1px 0 rgba(216,233,252,0.35), 0 2px 6px rgba(25,78,147,0.25)',
                          }
                        : undefined
                    }
                  >
                    <p>{m.text}</p>
                    <p className={`text-[10px] mt-1 tabular ${m.from === 'shop' ? 'text-azure-100/80' : 'text-ink-faint'}`}>
                      {m.at.slice(11)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-4 py-3.5 border-t border-ice-200 bg-ice-50">
              <div className="flex items-center gap-2.5">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && send()}
                  placeholder={`Message ${c?.name.split(' ')[0] ?? ''}…`}
                  className="inset-well flex-1 px-4 py-2.5 text-sm bg-white placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-azure-400/60 rounded-xl"
                  aria-label="Message text"
                />
                <button onClick={send} className="btn-primary sheen !px-3.5" aria-label="Send message">
                  <SendHorizonal size={16} aria-hidden />
                </button>
              </div>
            </div>
          </Card>
        )}
      </div>

      {showNew && <NewThreadModal onClose={() => setShowNew(false)} onCreated={setSelId} />}
    </div>
  )
}
