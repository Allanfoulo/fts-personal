import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation, query } from "./_generated/server";
import { isDatabase } from "../src/domain/database.ts";

export const read = query({
  args: {},
  returns: v.union(v.null(), v.object({ data: v.string(), revision: v.number(), updatedAt: v.number() })),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to load your workspace.");
    const row = await ctx.db.query("workspaces").withIndex("by_user", q => q.eq("userId", userId)).unique();
    return row ? { data: row.data, revision: row.revision, updatedAt: row.updatedAt } : null;
  },
});

export const write = mutation({
  args: { data: v.string(), expectedRevision: v.number() },
  returns: v.number(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in to save your workspace.");
    if (args.data.length > 900_000) throw new Error("Workspace is too large. Export older records first.");
    let parsed: unknown;
    try { parsed = JSON.parse(args.data); } catch { throw new Error("Invalid workspace data."); }
    if (!isDatabase(parsed)) throw new Error("Invalid workspace data.");
    const row = await ctx.db.query("workspaces").withIndex("by_user", q => q.eq("userId", userId)).unique();
    if (!row) {
      if (args.expectedRevision !== 0) throw new Error("Workspace changed on another device. Export a JSON backup, then refresh.");
      await ctx.db.insert("workspaces", { userId, data: args.data, revision: 1, updatedAt: Date.now() });
      return 1;
    }
    if (row.revision !== args.expectedRevision) throw new Error("Workspace changed on another device. Export a JSON backup, then refresh.");
    await ctx.db.patch(row._id, { data: args.data, revision: row.revision + 1, updatedAt: Date.now() });
    return row.revision + 1;
  },
});
