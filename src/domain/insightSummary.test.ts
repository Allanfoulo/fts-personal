import test from "node:test";
import assert from "node:assert/strict";
import { createDemo } from "../data.ts";
import { calculatedInsight, insightFacts } from "./insightSummary.ts";

test("AI facts use selected currency and contain no transaction details or amounts", () => {
  const db = createDemo();
  db.accounts.push({ id: "dollar", name: "Dollar wallet", type: "Cash wallet", currency: "USD", openingBalance: 0 });
  db.transactions.push({ id: "usd-expense", type: "expense", amount: 999999, accountId: "dollar", categoryId: "entertainment", description: "Private purchase", date: "2026-12-12" });
  const zar = insightFacts(db, "2026-12", new Date("2026-12-27T12:00:00Z"));
  assert.equal(zar.largestCategory, "Housing");
  assert.ok(!JSON.stringify(zar).includes("Private purchase"));
  assert.ok(!JSON.stringify(zar).includes("999999"));
  db.preferences.currency = "USD";
  const usd = insightFacts(db, "2026-12", new Date("2026-12-27T12:00:00Z"));
  assert.equal(usd.largestCategory, "Entertainment");
});

test("calculated insight remains available without model output", () => {
  const db = createDemo();
  const facts = insightFacts(db, "2026-12", new Date("2026-12-27T12:00:00Z"));
  assert.ok(calculatedInsight(facts).length > 10);
  db.transactions = [];
  assert.match(calculatedInsight(insightFacts(db, "2026-12")), /Record a transaction/);
});
