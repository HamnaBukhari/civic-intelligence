import { db as defaultDb } from "../../db";
import { conversations, messages } from "@shared/schema";
import { eq, desc, and } from "drizzle-orm";

export interface IChatStorage {
  getConversation(id: number, userId: string): Promise<typeof conversations.$inferSelect | undefined>;
  getAllConversations(userId: string): Promise<(typeof conversations.$inferSelect)[]>;
  createConversation(title: string, userId: string): Promise<typeof conversations.$inferSelect>;
  updateConversation(id: number, userId: string, title: string): Promise<typeof conversations.$inferSelect | undefined>;
  deleteConversation(id: number, userId: string): Promise<boolean>;
  getMessagesByConversation(conversationId: number, userId: string): Promise<(typeof messages.$inferSelect)[]>;
  createMessage(conversationId: number, userId: string, role: string, content: string): Promise<typeof messages.$inferSelect | undefined>;
}

export function createChatStorage(database: typeof defaultDb = defaultDb): IChatStorage {
  const storage: IChatStorage = {
    async getConversation(id: number, userId: string) {
      const [conversation] = await database
        .select()
        .from(conversations)
        .where(and(eq(conversations.id, id), eq(conversations.userId, userId)));
      return conversation;
    },

    async getAllConversations(userId: string) {
      return database
        .select()
        .from(conversations)
        .where(eq(conversations.userId, userId))
        .orderBy(desc(conversations.createdAt));
    },

    async createConversation(title: string, userId: string) {
      const [conversation] = await database.insert(conversations).values({ title, userId }).returning();
      return conversation;
    },

    async updateConversation(id: number, userId: string, title: string) {
      const [conversation] = await database
        .update(conversations)
        .set({ title })
        .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
        .returning();
      return conversation;
    },

    async deleteConversation(id: number, userId: string) {
      const result = await database
        .delete(conversations)
        .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
        .returning({ id: conversations.id });
      return result.length > 0;
    },

    async getMessagesByConversation(conversationId: number, userId: string) {
      const owner = await storage.getConversation(conversationId, userId);
      if (!owner) return [];
      return database
        .select()
        .from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(messages.createdAt);
    },

    async createMessage(conversationId: number, userId: string, role: string, content: string) {
      const owner = await storage.getConversation(conversationId, userId);
      if (!owner) return undefined;
      const [message] = await database.insert(messages).values({ conversationId, role, content }).returning();
      return message;
    },
  };

  return storage;
}

export const chatStorage = createChatStorage();
