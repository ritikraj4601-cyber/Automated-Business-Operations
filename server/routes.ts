import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { registerChatRoutes } from "./replit_integrations/chat";
import { db } from "./db";
import { operations, emailAlerts } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { initializeDatabase } from "./db-init";

export async function registerRoutes(app: Express): Promise<Server> {
  await initializeDatabase();

  registerChatRoutes(app);

  app.get("/api/operations", async (_req, res) => {
    try {
      const ops = await db.select().from(operations).orderBy(desc(operations.createdAt));
      res.json(ops);
    } catch (error) {
      console.error("Error fetching operations:", error);
      res.status(500).json({ error: "Failed to fetch operations" });
    }
  });

  app.post("/api/operations", async (req, res) => {
    try {
      const { type, title, description, status, agentType, result } = req.body;
      const [op] = await db.insert(operations).values({
        type,
        title,
        description,
        status: status || "completed",
        agentType: agentType || "ceo",
        result,
      }).returning();
      res.status(201).json(op);
    } catch (error) {
      console.error("Error creating operation:", error);
      res.status(500).json({ error: "Failed to create operation" });
    }
  });

  app.get("/api/email-alerts", async (_req, res) => {
    try {
      const alerts = await db.select().from(emailAlerts).orderBy(desc(emailAlerts.createdAt));
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching email alerts:", error);
      res.status(500).json({ error: "Failed to fetch email alerts" });
    }
  });

  app.post("/api/email-alerts", async (req, res) => {
    try {
      const { email, alertType, enabled } = req.body;
      const [alert] = await db.insert(emailAlerts).values({
        email,
        alertType,
        enabled: enabled !== false,
      }).returning();
      res.status(201).json(alert);
    } catch (error) {
      console.error("Error creating email alert:", error);
      res.status(500).json({ error: "Failed to create email alert" });
    }
  });

  app.put("/api/email-alerts/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { enabled } = req.body;
      const [alert] = await db.update(emailAlerts).set({ enabled }).where(eq(emailAlerts.id, id)).returning();
      res.json(alert);
    } catch (error) {
      console.error("Error updating email alert:", error);
      res.status(500).json({ error: "Failed to update email alert" });
    }
  });

  app.delete("/api/email-alerts/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await db.delete(emailAlerts).where(eq(emailAlerts.id, id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting email alert:", error);
      res.status(500).json({ error: "Failed to delete email alert" });
    }
  });

  app.get("/api/dashboard", async (_req, res) => {
    try {
      const allOps = await db.select().from(operations).orderBy(desc(operations.createdAt));
      const allConvos = await db.select().from(operations);
      const alerts = await db.select().from(emailAlerts);

      const totalOps = allOps.length;
      const completedOps = allOps.filter(o => o.status === "completed").length;
      const ceoOps = allOps.filter(o => o.agentType === "ceo").length;
      const cooOps = allOps.filter(o => o.agentType === "coo").length;
      const recentOps = allOps.slice(0, 5);
      const activeAlerts = alerts.filter(a => a.enabled).length;

      res.json({
        totalOperations: totalOps,
        completedOperations: completedOps,
        ceoOperations: ceoOps,
        cooOperations: cooOps,
        activeAlerts,
        recentOperations: recentOps,
      });
    } catch (error) {
      console.error("Error fetching dashboard:", error);
      res.status(500).json({ error: "Failed to fetch dashboard data" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
