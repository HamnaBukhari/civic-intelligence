import type { Express, Request, Response, NextFunction } from "express";
import OpenAI from "openai";
import { z } from "zod";
import { chatStorage } from "./storage";
import { AI_BUDGETS, consumeAiBudget } from "../../ai-usage";
import { requireAuth } from "../../auth-guards";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

type ChatClient = {
  chat: {
    completions: {
      create: (...args: any[]) => Promise<any>;
    };
  };
};

export function registerChatRoutes(
  app: Express,
  storage = chatStorage,
  budgetChecker: typeof consumeAiBudget = consumeAiBudget,
  openaiClient: ChatClient = openai,
): void {
  // Get all conversations
  app.get("/api/conversations", requireAuth, async (req: Request, res: Response) => {
    try {
      const conversations = await storage.getAllConversations(req.session.userId!);
      res.json(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  // Get single conversation with messages
  app.get("/api/conversations/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const id = parseInt(String(req.params.id), 10);
      const conversation = await storage.getConversation(id, req.session.userId!);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const messages = await storage.getMessagesByConversation(id, req.session.userId!);
      res.json({ ...conversation, messages });
    } catch (error) {
      console.error("Error fetching conversation:", error);
      res.status(500).json({ error: "Failed to fetch conversation" });
    }
  });

  // Create new conversation
  app.post("/api/conversations", requireAuth, async (req: Request, res: Response) => {
    try {
      const parsed = z.object({ title: z.string().trim().min(1).max(200).optional() }).safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Title must be 1-200 characters" });
      const conversation = await storage.createConversation(parsed.data.title || "New Chat", req.session.userId!);
      res.status(201).json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  // Update title only when the current user owns the conversation.
  app.patch("/api/conversations/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const id = parseInt(String(req.params.id), 10);
      const parsed = z.object({ title: z.string().trim().min(1).max(200) }).safeParse(req.body);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid conversation id" });
      if (!parsed.success) return res.status(400).json({ error: "Title must be 1-200 characters" });
      const conversation = await storage.updateConversation(id, req.session.userId!, parsed.data.title);
      if (!conversation) return res.status(404).json({ error: "Conversation not found" });
      res.json(conversation);
    } catch (error) {
      console.error("Error updating conversation:", error);
      res.status(500).json({ error: "Failed to update conversation" });
    }
  });

  // Delete conversation
  app.delete("/api/conversations/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const id = parseInt(String(req.params.id), 10);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Invalid conversation id" });
      const deleted = await storage.deleteConversation(id, req.session.userId!);
      if (!deleted) return res.status(404).json({ error: "Conversation not found" });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting conversation:", error);
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  // Send message and get AI response (streaming)
  app.post("/api/conversations/:id/messages", requireAuth, async (req: Request, res: Response) => {
    try {
      const conversationId = parseInt(String(req.params.id), 10);
      if (!Number.isInteger(conversationId) || conversationId <= 0) {
        return res.status(400).json({ error: "Invalid conversation id" });
      }
      const parsed = z.object({ content: z.string().trim().min(1).max(4000) }).safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Message must be 1-4000 characters" });

      const userId = req.session.userId!;
      const conversation = await storage.getConversation(conversationId, userId);
      if (!conversation) return res.status(404).json({ error: "Conversation not found" });

      const budget = await budgetChecker(userId, "chat", AI_BUDGETS.chat);
      if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });

      // Save user message
      const userMessage = await storage.createMessage(conversationId, userId, "user", parsed.data.content);
      if (!userMessage) return res.status(404).json({ error: "Conversation not found" });

      // Get conversation history for context
      const messages = await storage.getMessagesByConversation(conversationId, userId);
      const chatMessages = messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

      // Set up SSE
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      // Stream response from OpenAI
      const stream = await openaiClient.chat.completions.create({
        model: "gpt-5.1",
        messages: chatMessages,
        stream: true,
        max_completion_tokens: 8192,
      });

      let fullResponse = "";

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          fullResponse += content;
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      // Save assistant message
      await storage.createMessage(conversationId, userId, "assistant", fullResponse);

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error sending message:", error);
      // Check if headers already sent (SSE streaming started)
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Failed to send message" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Failed to send message" });
      }
    }
  });
}
