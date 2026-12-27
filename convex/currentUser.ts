import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { components } from "./_generated/api";
import { query } from "./_generated/server";

export const loggedInUser = query({
  args: {},
  returns: v.union(v.null(), v.object({
    id: v.id("users"),
    identifier: v.string(),
    method: v.union(v.literal("username"), v.literal("email")),
  })),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get("users", userId);
    if (user === null) return null;
    const username = await ctx.runQuery(components.authUsername.public.getUsername, { userId });
    if (username !== null) return { id: user._id, identifier: username, method: "username" as const };
    const email = await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, { userId });
    if (email === null) throw new Error("Signed-in account has no email.");
    return { id: user._id, identifier: email, method: "email" as const };
  },
});
