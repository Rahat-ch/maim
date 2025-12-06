import Dexie, { type EntityTable } from "dexie"

export interface Message {
  id: string
  conversationId: string
  fromUserId: string
  fromUsername: string
  content: string
  timestamp: Date
  isAutoReply?: boolean
}

export interface Conversation {
  id: string
  recipientId: string
  recipientUsername: string
  lastMessageAt: Date
  unreadCount: number
}

interface RoomMessageRecord {
  id: string
  roomId: string
  fromUserId: string
  fromUsername: string
  content: string
  timestamp: Date
}

const db = new Dexie("maim") as Dexie & {
  messages: EntityTable<Message, "id">
  conversations: EntityTable<Conversation, "id">
  roomMessages: EntityTable<RoomMessageRecord, "id">
}

db.version(1).stores({
  messages: "id, conversationId, timestamp",
  conversations: "id, lastMessageAt",
})

db.version(2).stores({
  messages: "id, conversationId, timestamp",
  conversations: "id, lastMessageAt",
  roomMessages: "id, roomId, timestamp",
})

export { db }

export function getConversationId(userId1: string, userId2: string): string {
  return [userId1, userId2].sort().join("-")
}

export async function saveMessage(message: Message) {
  // Use put instead of add to handle duplicates gracefully
  await db.messages.put(message)

  const conv = await db.conversations.get(message.conversationId)
  if (conv) {
    await db.conversations.update(message.conversationId, {
      lastMessageAt: message.timestamp,
    })
  }
}

export async function getMessages(conversationId: string, limit = 100) {
  return db.messages
    .where("conversationId")
    .equals(conversationId)
    .sortBy("timestamp")
    .then((msgs) => msgs.slice(-limit))
}

export async function markConversationRead(conversationId: string) {
  await db.conversations.update(conversationId, { unreadCount: 0 })
}

export async function getOrCreateConversation(
  recipientId: string,
  recipientUsername: string,
  currentUserId: string
): Promise<Conversation> {
  const conversationId = getConversationId(currentUserId, recipientId)

  let conv = await db.conversations.get(conversationId)
  if (!conv) {
    conv = {
      id: conversationId,
      recipientId,
      recipientUsername,
      lastMessageAt: new Date(),
      unreadCount: 0,
    }
    await db.conversations.put(conv)
  }

  return conv
}

export async function getAllConversations() {
  return db.conversations.orderBy("lastMessageAt").reverse().toArray()
}

// Room messages
export interface RoomMessageDB {
  id: string
  roomId: string
  fromUserId: string
  fromUsername: string
  content: string
  timestamp: Date
}

export async function saveRoomMessage(message: RoomMessageDB) {
  await db.roomMessages.put(message)
}

export async function getRoomMessages(roomId: string, limit = 100) {
  return db.roomMessages
    .where("roomId")
    .equals(roomId)
    .sortBy("timestamp")
    .then((msgs) => msgs.slice(-limit))
}
