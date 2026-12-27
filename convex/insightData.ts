import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { isDatabase } from "../src/domain/database.ts";
import { insightFacts } from "../src/domain/insightSummary.ts";

const factsValidator = v.object({
  hasActivity: v.boolean(),
  largestCategory: v.union(v.null(), v.string()),
  spendingTrend: v.union(v.literal("higher"), v.literal("lower"), v.literal("steady"), v.literal("noPreviousPeriod")),
  nearLimitCategories: v.array(v.string()),
  billsDueSoon: v.number(),
  privacy: v.boolean(),
});

export const readFacts = internalQuery({
  args: {},
  returns: v.union(v.null(), factsValidator),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const workspace = await ctx.db.query("workspaces").withIndex("by_user", q => q.eq("userId", userId)).unique();
    if (!workspace) return null;
    const parsed: unknown = JSON.parse(workspace.data);
    if (!isDatabase(parsed)) throw new Error("Workspace data is invalid.");
    return insightFacts(parsed, parsed.preferences.month);
  },
});

export const reserveRequest = internalMutation({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return false;
    const now = Date.now();
    const row = await ctx.db.query("insightRequests").withIndex("by_user", q => q.eq("userId", userId)).unique();
    if (row && now - row.requestedAt < 30_000) return false;
    if (row) await ctx.db.patch(row._id, { requestedAt: now });
    else await ctx.db.insert("insightRequests", { userId, requestedAt: now });
    return true;
  },
});
