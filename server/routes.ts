
import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

import { runAgent } from "./agent";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.post(api.agent.run.path, async (req, res) => {
    try {
      const { prompt } = api.agent.run.input.parse(req.body);
      // Run agent in background (don't await) or await if fast?
      // For a demo, we can await or fire and forget. 
      // Since it logs to DB, fire and forget is better for long tasks, but for simple demo await is fine.
      runAgent(prompt).catch(console.error);
      res.json({ success: true, message: "Agent started" });
    } catch (error) {
       res.status(500).json({ success: false, message: (error as Error).message });
    }
  });

  app.get(api.logs.list.path, async (req, res) => {
    const logs = await storage.getLogs();
    res.json(logs);
  });

  app.post(api.logs.create.path, async (req, res) => {
    try {
      const input = api.logs.create.input.parse(req.body);
      const log = await storage.createLog(input);
      res.status(201).json(log);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({
          message: err.errors[0].message,
        });
      } else {
        res.status(500).json({ message: "Internal Server Error" });
      }
    }
  });

  app.delete(api.logs.clear.path, async (req, res) => {
    await storage.clearLogs();
    res.status(204).send();
  });

  return httpServer;
}
