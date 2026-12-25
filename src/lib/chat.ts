import type { ChatAccount, ChatCategory, ChatFilter, ChatMessage, ChatPersona, ChatThread } from './types'

export const CHAT_PERSONAS: Record<ChatPersona, ChatAccount> = {
  adon: { id: 'adon', name: 'Alex Brennan', role: 'Admin' },
  scheduler: { id: 'scheduler', name: 'Riley Cho', role: 'Admin' },
  regional: { id: 'regional', name: 'Morgan Ellis', role: 'Admin' },
  supervisor: { id: 'supervisor', name: 'Jordan Hale', role: 'RN' },
}

export const CHAT_THREADS: ChatThread[] = [
  { id: 'all-staffing', category: 'facility', name: 'All Staff', memberCount: 28 },
  { id: 'shift-handoff', category: 'facility', name: 'Shift Handoff', memberCount: 16 },
  { id: 'call-offs-coverage', category: 'facility', name: 'Call-Offs & Coverage', memberCount: 12 },
  { id: 'group-rns', category: 'position', name: 'RNs', memberCount: 6 },
  { id: 'group-lpns', category: 'position', name: 'LPNs', memberCount: 8 },
  { id: 'group-cnas', category: 'position', name: 'CNAs / Aides', memberCount: 14 },
  { id: 'group-1st-day', category: 'position', name: '1st Floor · 1st Shift', memberCount: 7 },
  { id: 'group-2nd-eve', category: 'position', name: '2nd Floor · 2nd Shift', memberCount: 6 },
  {
    id: 'dm-maya-chen',
    category: 'direct',
    name: 'Maya Chen',
    memberCount: 2,
    peer: { id: 'maya-chen', name: 'Maya Chen', role: 'RN' },
  },
  {
    id: 'dm-dana-ruiz',
    category: 'direct',
    name: 'Dana Ruiz',
    memberCount: 2,
    peer: { id: 'dana-ruiz', name: 'Dana Ruiz', role: 'LPN' },
  },
  {
    id: 'dm-keisha-brown',
    category: 'direct',
    name: 'Keisha Brown',
    memberCount: 2,
    peer: { id: 'keisha-brown', name: 'Keisha Brown', role: 'CNA' },
  },
  {
    id: 'dm-casey-bloom',
    category: 'direct',
    name: 'Casey Bloom',
    memberCount: 2,
    peer: { id: 'casey-bloom', name: 'Casey Bloom', role: 'Agency' },
  },
]

export const CHAT_SECTIONS: { id: ChatCategory; title: string; filter: ChatFilter }[] = [
  { id: 'facility', title: 'Facility Channels', filter: 'groups' },
  { id: 'position', title: 'Position Groups', filter: 'positions' },
  { id: 'direct', title: 'Direct Messages', filter: 'direct' },
]

export function threadById(id: string): ChatThread {
  return CHAT_THREADS.find((item) => item.id === id) ?? CHAT_THREADS[0]
}

export function personaAccount(persona: ChatPersona): ChatAccount {
  return CHAT_PERSONAS[persona]
}

export function filterThreads(filter: ChatFilter): ChatThread[] {
  if (filter === 'groups') return CHAT_THREADS.filter((item) => item.category === 'facility')
  if (filter === 'positions') return CHAT_THREADS.filter((item) => item.category === 'position')
  if (filter === 'direct') return CHAT_THREADS.filter((item) => item.category === 'direct')
  return CHAT_THREADS
}

export function groupedThreads(filter: ChatFilter): { title: string; threads: ChatThread[] }[] {
  return CHAT_SECTIONS.filter((section) => filter === 'all' || section.filter === filter).map((section) => ({
    title: section.title,
    threads: CHAT_THREADS.filter((thread) => thread.category === section.id),
  }))
}

export function lastMessageForThread(messages: ChatMessage[], threadId: string): ChatMessage | undefined {
  return [...messages].reverse().find((item) => item.threadId === threadId)
}

export function unreadCountForThread(messages: ChatMessage[], threadId: string, seenIds: Set<string>): number {
  return messages.filter((item) => item.threadId === threadId && !seenIds.has(item.id)).length
}

export function normalizeChatMessage(raw: Partial<ChatMessage> & { channel?: string; persona?: ChatPersona }): ChatMessage | null {
  if (!raw?.id || !raw.body || !raw.createdAt) return null
  const threadId = raw.threadId || raw.channel || 'all-staffing'
  const sender = raw.sender ?? (raw.persona ? personaAccount(raw.persona) : CHAT_PERSONAS.adon)
  return {
    id: raw.id,
    threadId,
    channel: raw.channel as ChatMessage['channel'],
    persona: raw.persona,
    sender,
    body: raw.body,
    createdAt: raw.createdAt,
    shiftTag: raw.shiftTag,
  }
}
