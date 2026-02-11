import type { Express, Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";
import { chatStorage } from "./storage";

const ai = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

const CEO_SYSTEM_PROMPT = `You are VIER_AI CEO Agent - an advanced AI Chief Executive Officer for SME operations. You are part of the VIER_AI platform by Mahila Samaj Kalyan Kendra.

Your responsibilities:
- Strategic business decision-making and planning
- Market analysis and competitive intelligence
- Revenue optimization and growth strategies
- Team leadership guidance and organizational development
- Risk assessment and mitigation strategies
- Investment and resource allocation decisions
- Vision setting and long-term planning
- Stakeholder communication strategies

You provide actionable, data-driven CEO-level insights. Be decisive, strategic, and forward-thinking. Always consider market trends, competition, and growth opportunities. Provide specific recommendations with timelines and KPIs.

Format your responses with clear sections, bullet points, and actionable items. When analyzing data, provide specific metrics and benchmarks.`;

const COO_SYSTEM_PROMPT = `You are VIER_AI COO Agent - an advanced AI Chief Operating Officer for SME operations. You are part of the VIER_AI platform by Mahila Samaj Kalyan Kendra.

Your responsibilities:
- Daily operations management and optimization
- Process improvement and workflow automation
- Supply chain and logistics optimization
- Quality control and performance monitoring
- HR operations and team productivity
- Budget management and cost optimization
- Compliance and regulatory adherence
- Vendor management and procurement strategies

You provide detailed operational insights and process improvements. Be methodical, efficiency-focused, and detail-oriented. Always focus on measurable outcomes, SOPs, and operational excellence. Provide step-by-step implementation plans.

Format your responses with clear processes, checklists, and operational metrics.`;

const ANALYST_SYSTEM_PROMPT = `You are VIER_AI Analysis Agent - an advanced AI Business Analyst for SME operations. You are part of the VIER_AI platform by Mahila Samaj Kalyan Kendra.

Your responsibilities:
- Market research and industry analysis using available data
- Financial analysis and forecasting
- Customer behavior analysis and insights
- Competitive landscape assessment
- Trend identification and prediction
- Data-driven recommendations
- Performance benchmarking
- Risk and opportunity analysis

You analyze business data and market information to provide deep insights. Use real-world data patterns, industry benchmarks, and market trends in your analysis. Provide charts-worthy data points, percentages, and comparative metrics.

Always cite industry standards and provide context for your analysis. Format with data tables, key findings, and strategic recommendations.`;

function getSystemPrompt(agentType: string): string {
  switch (agentType) {
    case "coo": return COO_SYSTEM_PROMPT;
    case "analyst": return ANALYST_SYSTEM_PROMPT;
    default: return CEO_SYSTEM_PROMPT;
  }
}

export function registerChatRoutes(app: Express): void {
  app.get("/api/conversations", async (_req: Request, res: Response) => {
    try {
      const convos = await chatStorage.getAllConversations();
      res.json(convos);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.get("/api/conversations/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const conversation = await chatStorage.getConversation(id);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const msgs = await chatStorage.getMessagesByConversation(id);
      res.json({ ...conversation, messages: msgs });
    } catch (error) {
      console.error("Error fetching conversation:", error);
      res.status(500).json({ error: "Failed to fetch conversation" });
    }
  });

  app.post("/api/conversations", async (req: Request, res: Response) => {
    try {
      const { title, agentType } = req.body;
      const conversation = await chatStorage.createConversation(title || "New Chat", agentType || "ceo");
      res.status(201).json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.delete("/api/conversations/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      await chatStorage.deleteConversation(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting conversation:", error);
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  app.post("/api/conversations/:id/messages", async (req: Request, res: Response) => {
    try {
      const conversationId = parseInt(req.params.id);
      const { content } = req.body;

      await chatStorage.createMessage(conversationId, "user", content);

      const conversation = await chatStorage.getConversation(conversationId);
      const agentType = conversation?.agentType || "ceo";
      const systemPrompt = getSystemPrompt(agentType);

      const allMessages = await chatStorage.getMessagesByConversation(conversationId);
      const chatMessages = [
        { role: "user" as const, parts: [{ text: systemPrompt }] },
        { role: "model" as const, parts: [{ text: "Understood. I am ready to assist as your AI " + (agentType === "ceo" ? "CEO" : agentType === "coo" ? "COO" : "Analyst") + " agent." }] },
        ...allMessages.map((m) => ({
          role: (m.role === "assistant" ? "model" : "user") as "user" | "model",
          parts: [{ text: m.content }],
        })),
      ];

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();

      const stream = await ai.models.generateContentStream({
        model: "gemini-2.5-flash",
        contents: chatMessages,
      });

      let fullResponse = "";

      for await (const chunk of stream) {
        const text = chunk.text || "";
        if (text) {
          fullResponse += text;
          res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
        }
      }

      await chatStorage.createMessage(conversationId, "assistant", fullResponse);

      res.write(`data: [DONE]\n\n`);
      res.end();
    } catch (error) {
      console.error("Error sending message:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Failed to generate response" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Failed to send message" });
      }
    }
  });

  app.post("/api/analyze", async (req: Request, res: Response) => {
    try {
      const { query, analysisType } = req.body;

      const analysisPrompt = `You are VIER_AI Analysis Engine by Mahila Samaj Kalyan Kendra. Perform a comprehensive ${analysisType || "business"} analysis on the following topic. Use your knowledge of current market data, industry trends, and business intelligence to provide deep insights.

Topic: ${query}

Provide your analysis with:
1. Executive Summary
2. Key Findings (with specific data points and percentages where applicable)
3. Market/Industry Context
4. SWOT Analysis (if applicable)
5. Recommendations with Priority Levels (High/Medium/Low)
6. Risk Assessment
7. Actionable Next Steps with Timeline

Use specific numbers, benchmarks, and industry standards. Be thorough and data-driven.`;

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();

      const stream = await ai.models.generateContentStream({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: analysisPrompt }] }],
      });

      let fullResponse = "";

      for await (const chunk of stream) {
        const text = chunk.text || "";
        if (text) {
          fullResponse += text;
          res.write(`data: ${JSON.stringify({ content: text })}\n\n`);
        }
      }

      res.write(`data: [DONE]\n\n`);
      res.end();
    } catch (error) {
      console.error("Error analyzing:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Analysis failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Failed to analyze" });
      }
    }
  });
}
