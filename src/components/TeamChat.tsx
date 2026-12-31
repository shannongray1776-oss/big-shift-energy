import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { loadChatMessages, loadSeenChatIds, saveChatMessages, saveSeenChatIds } from '../data/sample'
import {
  groupedThreads,
  lastMessageForThread,
  personaAccount,
  threadById,
  unreadCountForThread,
} from '../lib/chat'
import type { ChatAccount, ChatFilter, ChatMessage, ChatPersona, ChatRoleBadge, ChatThread, UrgentNeed } from '../lib/types'
import UrgentNeedBanner from './UrgentNeedBanner'

const FILTERS: { id: ChatFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'groups', label: 'Groups' },
  { id: 'positions', label: 'Positions' },
  { id: 'direct', label: 'Direct' },
]

const PERSONAS: { id: ChatPersona; name: string; role: string }[] = [
  { id: 'adon', name: 'Alex Brennan', role: 'Admin' },
  { id: 'scheduler', name: 'Riley Cho', role: 'Admin' },
  { id: 'regional', name: 'Morgan Ellis', role: 'Admin' },
  { id: 'supervisor', name: 'Jordan Hale', role: 'RN' },
]

function formatStamp(iso: string): string {
  const date = new Date(iso)
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function RoleBadge({ role }: { role: ChatRoleBadge }) {
  return <span className={`chat-role-badge role-${role.toLowerCase()}`}>{role}</span>
}

export default function TeamChat({
  persona,
  onPersona,
  urgentNeeds,
  onPickup,
  onMobileThread,
  initialMessages,
  persistMessages,
  threads,
  liveAccount,
  onRefresh,
}: {
  persona: ChatPersona
  onPersona: (persona: ChatPersona) => void
  urgentNeeds: UrgentNeed[]
  onPickup: (alert: UrgentNeed, name: string) => void
  onMobileThread?: (open: boolean) => void
  initialMessages?: ChatMessage[]
  persistMessages?: (messages: ChatMessage[]) => void
  threads?: ChatThread[]
  liveAccount?: ChatAccount
  onRefresh?: () => void
}) {
  const [filter, setFilter] = useState<ChatFilter>('all')
  const [threadId, setThreadId] = useState('all-staffing')
  const [mobileThread, setMobileThread] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>(() => initialMessages ?? loadChatMessages())
  const [seenIds, setSeenIds] = useState<string[]>(() => (initialMessages ? [] : loadSeenChatIds()))
  const [draft, setDraft] = useState('')
  const [pendingFile, setPendingFile] = useState<ChatMessage['attachment']>()
  const endRef = useRef<HTMLDivElement>(null)

  const seen = useMemo(() => new Set(seenIds), [seenIds])
  const sections = useMemo(() => groupedThreads(filter, threads), [filter, threads])
  const thread = threadById(threadId, threads)
  const visible = useMemo(() => messages.filter((item) => item.threadId === threadId), [messages, threadId])
  const current = liveAccount ?? personaAccount(persona)

  useEffect(() => {
    if (persistMessages) persistMessages(messages)
    else saveChatMessages(messages)
  }, [messages, persistMessages])

  useEffect(() => {
    if (!persistMessages) saveSeenChatIds(seenIds)
  }, [seenIds, persistMessages])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [visible.length, threadId, mobileThread])

  useEffect(() => {
    onMobileThread?.(mobileThread)
  }, [mobileThread, onMobileThread])

  useEffect(() => {
    return () => onMobileThread?.(false)
  }, [onMobileThread])

  function markThreadSeen(id: string) {
    const ids = messages.filter((item) => item.threadId === id).map((item) => item.id)
    setSeenIds((currentIds) => [...new Set([...currentIds, ...ids])])
  }

  function openThread(id: string) {
    setThreadId(id)
    setMobileThread(true)
    markThreadSeen(id)
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!body && !pendingFile) return
    const next: ChatMessage = {
      id: `chat-${Date.now()}`,
      threadId,
      sender: current,
      persona: liveAccount ? undefined : persona,
      body: body || pendingFile?.name || 'Attachment',
      createdAt: new Date().toISOString(),
      attachment: pendingFile,
    }
    setMessages((currentMessages) => [...currentMessages, next])
    setSeenIds((currentIds) => [...currentIds, next.id])
    setDraft('')
    setPendingFile(undefined)
  }

  const threadTitle = thread.category === 'direct' ? thread.peer?.name ?? thread.name : thread.name
  const threadMeta = thread.category === 'direct' ? 'Direct message' : `${thread.memberCount} members`

  return (
    <section
      className={`team-chat chat-shell${mobileThread ? ' is-thread-open' : ''}`}
      aria-label="Team Chat"
      data-testid="team-chat"
    >
      <aside className="chat-sidebar">
        <div className="chat-sidebar-head">
          <div>
            <p className="chat-kicker dash-section-kicker">Staff messages</p>
            <h2>Team Chat</h2>
          </div>
          {liveAccount ? (
            <button className="btn btn-ghost btn-small" type="button" onClick={() => onRefresh?.()}>
              Refresh
            </button>
          ) : (
            <label className="persona-switch">
              Viewing as
              <select value={persona} onChange={(event) => onPersona(event.target.value as ChatPersona)}>
                {PERSONAS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.role}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="chat-filter-chips" role="tablist" aria-label="Chat categories">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={filter === item.id ? 'active' : ''}
              data-testid={`chat-filter-${item.id}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="chat-thread-list">
          {sections.map((section) => (
            <section className="chat-section" key={section.title}>
              <h4>{section.title}</h4>
              <div className="chat-section-rows">
                {section.threads.map((item) => {
                  const last = lastMessageForThread(messages, item.id)
                  const unread = unreadCountForThread(messages, item.id, seen)
                  const role = item.peer?.role
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`chat-thread-row${threadId === item.id && mobileThread ? ' active' : ''}${
                        threadId === item.id ? ' is-selected' : ''
                      }`}
                      data-testid={`chat-thread-${item.id}`}
                      onClick={() => openThread(item.id)}
                    >
                      <div className="chat-thread-main">
                        <div className="chat-thread-title">
                          <strong>{item.peer?.name ?? item.name}</strong>
                          {role ? <RoleBadge role={role} /> : <span className="chat-role-badge role-group">{item.category === 'facility' ? 'Channel' : 'Group'}</span>}
                          {unread ? <span className="chat-unread">{unread}</span> : null}
                        </div>
                        <p>{last ? `${last.sender.name}: ${last.body}` : 'No messages yet.'}</p>
                      </div>
                      <time dateTime={last?.createdAt}>{last ? formatStamp(last.createdAt) : ''}</time>
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      </aside>

      <div className="chat-main">
        <header className="chat-head">
          <button
            className="chat-back"
            type="button"
            data-testid="chat-back"
            onClick={() => setMobileThread(false)}
          >
            {'< Back'}
          </button>
          <div className="chat-head-copy">
            <div className="chat-thread-title">
              <h3>{threadTitle}</h3>
              {thread.peer ? <RoleBadge role={thread.peer.role} /> : null}
            </div>
            <p className="muted">{threadMeta}</p>
          </div>
        </header>
        <div className="chat-stream">
          {thread.category === 'facility' ? <UrgentNeedBanner alerts={urgentNeeds} onPickup={onPickup} /> : null}
          {visible.map((message) => (
            <article className="chat-bubble" key={message.id} data-testid="chat-bubble">
              <div className="chat-message-meta">
                <strong>{message.sender.name}</strong>
                <RoleBadge role={message.sender.role} />
                <time dateTime={message.createdAt}>{formatStamp(message.createdAt)}</time>
                {message.shiftTag ? <span className="status-tag">{message.shiftTag}</span> : null}
              </div>
              <p>{message.body}</p>
              {message.attachment ? (
                message.attachment.mime.startsWith('image/') ? (
                  <img src={message.attachment.dataUrl} alt={message.attachment.name} style={{ maxWidth: '100%', borderRadius: 8 }} />
                ) : (
                  <a href={message.attachment.dataUrl} download={message.attachment.name}>
                    {message.attachment.name}
                  </a>
                )
              ) : null}
            </article>
          ))}
          <div ref={endRef} />
        </div>
        <form className="chat-composer" onSubmit={send}>
          <label className="sr-only" htmlFor="chat-draft">
            Message as {current.name}
          </label>
          <input
            id="chat-draft"
            data-testid="chat-input"
            value={draft}
            placeholder={`Message ${threadTitle} as ${current.name}`}
            onChange={(event) => setDraft(event.target.value)}
          />
          {liveAccount ? (
            <label className="btn btn-ghost btn-small">
              Attach
              <input
                type="file"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  if (file.size > 500_000) return
                  const reader = new FileReader()
                  reader.onload = () =>
                    setPendingFile({ name: file.name, mime: file.type || 'application/octet-stream', dataUrl: String(reader.result || '') })
                  reader.readAsDataURL(file)
                }}
              />
            </label>
          ) : null}
          <button className="btn btn-primary btn-small" type="submit" data-testid="chat-send">
            Send
          </button>
        </form>
      </div>
    </section>
  )
}
