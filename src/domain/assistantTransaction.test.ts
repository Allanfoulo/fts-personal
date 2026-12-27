import assert from "node:assert/strict";
import test from "node:test";
import { createDemo } from "../data.ts";
import { resolveAssistantIntent, transactionFromAssistantDraft, type AssistantIntent } from "./assistantTransaction.ts";

const garage: AssistantIntent = {
  type: "expense",
  amount: "250",
  accountHint: "cash",
  destinationHint: null,
  categoryHint: "garage",
  description: "Petrol at the garage",
  date: "2026-12-27",
};

test("garage paid in cash becomes a transport expense in integer minor units", () => {
  const db = createDemo();
  const { draft, question } = resolveAssistantIntent(db, garage);
  assert.equal(question, null);
  assert.ok(draft);
  const transaction = transactionFromAssistantDraft(db, draft, "assistant-1");
  assert.equal(transaction.amount, 25000);
  assert.equal(transaction.accountId, "cash");
  assert.equal(transaction.categoryId, "transport");
});

test("an ambiguous account asks instead of guessing", () => {
  const { draft, question } = resolveAssistantIntent(createDemo(), { ...garage, accountHint: null });
  assert.equal(draft, null);
  assert.match(question ?? "", /Which account/);
});

test("a transfer cannot cross currencies", () => {
  const db = createDemo();
  db.accounts.find(a => a.id === "savings")!.currency = "USD";
  assert.throws(() => transactionFromAssistantDraft(db, {
    type: "transfer", amount: "100", accountId: "main", toAccountId: "savings", categoryId: "transfer", description: "Move money", date: "2026-12-27",
  }, "assistant-2"), /same currency/);
});
