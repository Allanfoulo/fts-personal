import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
export default defineSchema({
  users: defineTable({}),
  workspaces: defineTable({
    userId: v.id("users"),
    data: v.string(),
    revision: v.number(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),
  insightRequests: defineTable({
    userId: v.id("users"),
    requestedAt: v.number(),
  }).index("by_user", ["userId"]),
  assistantThreads: defineTable({
    userId: v.id("users"),
    threadId: v.string(),
    lastRequestAt: v.number(),
  }).index("by_user", ["userId"]),
});
