import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, env } from "./_generated/server";
import { calculatedInsight, insightOptions, type InsightFacts } from "../src/domain/insightSummary.ts";

type InsightResult = { text: string; source: "ai" | "calculated" };

export const generate = action({
  args: {},
  returns: v.object({ text: v.string(), source: v.union(v.literal("ai"), v.literal("calculated")) }),
  handler: async (ctx): Promise<InsightResult> => {
    if (!(await ctx.auth.getUserIdentity())) throw new Error("Sign in to generate an insight.");
    const facts: InsightFacts | null = await ctx.runQuery(internal.insightData.readFacts, {});
    if (!facts) throw new Error("Set up a workspace first.");
    const fallback: InsightResult = { text: calculatedInsight(facts), source: "calculated" };
    const options = insightOptions(facts);
    const apiKey = env.OPENROUTER_API_KEY;
    if (!apiKey || facts.privacy || !facts.hasActivity) return fallback;
    if (!(await ctx.runMutation(internal.insightData.reserveRequest, {}))) return fallback;

    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "X-Title": "FT$ Personal",
        },
        body: JSON.stringify({
          model: "openai/gpt-5.6-luna",
          max_tokens: 80,
          messages: [
            { role: "system", content: "Choose the single most useful personal finance observation from the supplied options. Reply with only its id. Do not write a sentence or add commentary." },
            { role: "user", content: JSON.stringify({ facts, options }) },
          ],
        }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) return fallback;
      const result: unknown = await response.json();
      const text = (result as { choices?: Array<{ message?: { content?: unknown } }> }).choices?.[0]?.message?.content;
      if (typeof text !== "string") return fallback;
      const selected = options.find(option => option.id === text.trim().replace(/^['"]|['"]$/g, ""));
      if (!selected) return fallback;
      return { text: selected.text, source: "ai" as const };
    } catch {
      return fallback;
    }
  },
});
