import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { loadChatMessages, saveChatMessages } from '../data/sample'
import type { ChatChannel, ChatMessage, ChatPersona, UrgentNeed } from '../lib/types'
import UrgentNeedBanner from './UrgentNeedBanner'

const CHANNELS: { id: ChatChannel; label: string }[] = [
  { id: 'all-staffing', label: '#all-staffing' },
  { id: 'shift-handoff', label: '#shift-handoff' },
  { id: 'call-offs-coverage', label: '#call-offs-coverage' },
]

const PERSONAS: { id: ChatPersona; name: string; role: string }[] = [
  { id: 'adon', name: 'Alex Brennan', role: 'ADON' },
  { id: 'scheduler', name: 'Riley Cho', role: 'Scheduler' },
  { id: 'regional', name: 'Morgan Ellis', role: 'Regional' },
  { id: 'supervisor', name: 'Jordan Hale', role: 'RN Supervisor' },
]

function personaMeta(id: ChatPersona) {
  return PERSONAS.find((item) => item.id === id) ?? PERSONAS[0]
}

function formatStamp(iso: string): string {
  const date = new Date(iso)
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function TeamChat({
  persona,
  onPersona,
  urgentNeeds,
  onPickup,
}: {
  persona: ChatPersona
  onPersona: (persona: ChatPersona) => void
  urgentNeeds: UrgentNeed[]
  onPickup: (alert: UrgentNeed, name: string) => void
}) {
  const [channel, setChannel] = useState<ChatChannel>('all-staffing')
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatMessages())
  const [draft, setDraft] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  const visible = useMemo(
    () => (channel === 'all-staffing' ? messages : messages.filter((item) => item.channel === channel)),
    [channel, messages],
  )

  useEffect(() => {
    saveChatMessages(messages)
  }, [messages])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [visible.length, channel])

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!body) return
    const next: ChatMessage = {
      id: `chat-${Date.now()}`,
      channel,
      persona,
      body,
      createdAt: new Date().toISOString(),
    }
    setMessages((current) => [...current, next])
    setDraft('')
  }

  const current = personaMeta(persona)

  return (
    <section className="team-chat" aria-label="Admin team chat">
      <aside className="chat-channels">
        <p className="chat-kicker">Channels</p>
        {CHANNELS.map((item) => (
          <button
            key={item.id}
            className={`channel-link${channel === item.id ? ' active' : ''}`}
            type="button"
            onClick={() => setChannel(item.id)}
          >
            {item.label}
          </button>
        ))}
      </aside>
      <div className="chat-main">
        <header className="chat-head">
          <div>
            <h3>{CHANNELS.find((item) => item.id === channel)?.label}</h3>
            <p className="muted">Account users coordinating coverage, handoff, and call-offs.</p>
          </div>
          <label className="persona-switch">
            Viewing as
            <select value={persona} onChange={(event) => onPersona(event.target.value as ChatPersona)}>
              {PERSONAS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.role} ({item.name})
                </option>
              ))}
            </select>
          </label>
        </header>
        <div className="chat-stream">
          <UrgentNeedBanner alerts={urgentNeeds} onPickup={onPickup} />
          {visible.map((message) => {
            const sender = personaMeta(message.persona)
            return (
              <article className="chat-message" key={message.id}>
                <div className="chat-message-meta">
                  <strong>{sender.name}</strong>
                  <span className="role-badge">{sender.role}</span>
                  <time dateTime={message.createdAt}>{formatStamp(message.createdAt)}</time>
                  {message.shiftTag ? <span className="status-tag">{message.shiftTag}</span> : null}
                </div>
                <p>{message.body}</p>
              </article>
            )
          })}
          <div ref={endRef} />
        </div>
        <form className="chat-composer" onSubmit={send}>
          <label className="sr-only" htmlFor="chat-draft">
            Message as {current.role}
          </label>
          <input
            id="chat-draft"
            data-testid="chat-input"
            value={draft}
            placeholder={`Message ${CHANNELS.find((item) => item.id === channel)?.label} as ${current.role}`}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button className="btn btn-primary btn-small" type="submit" data-testid="chat-send">
            Send
          </button>
        </form>
      </div>
    </section>
  )
}
