import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
export const createUser = internalMutation({
  args: { method: v.union(
    v.object({ name: v.literal("usernamePassword"), profile: v.object({}) }),
    v.object({ name: v.literal("emailPassword"), profile: v.object({}) }),
  ) },
  returns: v.id("users"),
  handler: async (ctx) => ctx.db.insert("users", {}),
});
