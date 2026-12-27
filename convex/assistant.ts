import { createThread, listUIMessages, vStreamUIMessagesReturnValue } from "@convex-dev/agent";
import { getAuthUserId } from "@convex-dev/auth/server";
import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";

export const thread = query({
  args: {},
  returns: v.union(v.null(), v.string()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to use the money assistant.");
    const row = await ctx.db.query("assistantThreads").withIndex("by_user", q => q.eq("userId", userId)).unique();
    return row?.threadId ?? null;
  },
});

export const ensureThread = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to use the money assistant.");
    const row = await ctx.db.query("assistantThreads").withIndex("by_user", q => q.eq("userId", userId)).unique();
    if (row) return row.threadId;
    const threadId = await createThread(ctx, components.agent, { userId: String(userId), title: "Money assistant" });
    await ctx.db.insert("assistantThreads", { userId, threadId, lastRequestAt: 0 });
    return threadId;
  },
});

export const messages = query({
  args: { threadId: v.string(), paginationOpts: paginationOptsValidator },
  returns: vStreamUIMessagesReturnValue,
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to view assistant messages.");
    const row = await ctx.db.query("assistantThreads").withIndex("by_user", q => q.eq("userId", userId)).unique();
    if (row?.threadId !== args.threadId) throw new Error("Assistant conversation not found.");
    return await listUIMessages(ctx, components.agent, args);
  },
});

export const readWorkspace = internalQuery({
  args: { threadId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to use the money assistant.");
    const thread = await ctx.db.query("assistantThreads").withIndex("by_user", q => q.eq("userId", userId)).unique();
    if (thread?.threadId !== args.threadId) throw new Error("Assistant conversation not found.");
    const workspace = await ctx.db.query("workspaces").withIndex("by_user", q => q.eq("userId", userId)).unique();
    if (!workspace) throw new Error("Set up a workspace first.");
    return workspace.data;
  },
});

export const reserveRequest = internalMutation({
  args: { threadId: v.string() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to use the money assistant.");
    const row = await ctx.db.query("assistantThreads").withIndex("by_user", q => q.eq("userId", userId)).unique();
    if (row?.threadId !== args.threadId) throw new Error("Assistant conversation not found.");
    if (Date.now() - row.lastRequestAt < 4_000) return false;
    await ctx.db.patch(row._id, { lastRequestAt: Date.now() });
    return true;
  },
});
