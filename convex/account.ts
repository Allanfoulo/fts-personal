import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { components } from "./_generated/api";
import { mutation } from "./_generated/server";

export const changeUsername = mutation({
  args: { newUsername: v.string(), currentPassword: v.string() },
  returns: v.union(
    v.object({ success: v.literal(true), username: v.string() }),
    v.object({
      success: v.literal(false),
      error: v.union(
        v.literal("NOT_LOGGED_IN"),
        v.literal("NOT_USERNAME_ACCOUNT"),
        v.literal("INVALID_CREDENTIALS"),
        v.literal("RATE_LIMITED"),
        v.literal("USERNAME_TAKEN"),
        v.literal("INVALID_USERNAME"),
      ),
      retryAfterMs: v.optional(v.number()),
    }),
  ),
  handler: async (ctx, { newUsername, currentPassword }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null || await ctx.db.get("users", userId) === null)
      return { success: false as const, error: "NOT_LOGGED_IN" as const };
    const currentUsername = await ctx.runQuery(components.authUsername.public.getUsername, { userId });
    if (currentUsername === null)
      return { success: false as const, error: "NOT_USERNAME_ACCOUNT" as const };

    const verified = await ctx.runMutation(components.authPassword.public.verifyPassword, {
      userId, password: currentPassword,
    });
    if (!verified.success) {
      if (verified.userError.error === "RATE_LIMITED")
        return { success: false as const, error: "RATE_LIMITED" as const, retryAfterMs: verified.userError.retryAfterMs };
      return { success: false as const, error: "INVALID_CREDENTIALS" as const };
    }

    const changed = await ctx.runMutation(components.authUsername.public.setUsername, {
      userId, username: newUsername,
    });
    if (!changed.success)
      return {
        success: false as const,
        error: changed.userError.error === "USERNAME_TAKEN" ? "USERNAME_TAKEN" as const : "INVALID_USERNAME" as const,
      };
    return { success: true as const, username: newUsername };
  },
});
