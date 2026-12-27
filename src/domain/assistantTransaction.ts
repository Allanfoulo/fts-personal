import type { Database, Transaction } from "./database.ts";
import { minor } from "../finance.ts";

export type AssistantDraft = {
  type: Transaction["type"];
  amount: string;
  accountId: string;
  toAccountId: string | null;
  categoryId: string;
  description: string;
  date: string;
};

export type AssistantIntent = {
  type: Transaction["type"];
  amount: string;
  accountHint: string | null;
  destinationHint: string | null;
  categoryHint: string | null;
  description: string;
  date: string;
};

function findAccount(db: Database, hint: string | null, excludeId?: string) {
  const available = db.accounts.filter(a => a.id !== excludeId);
  if (!hint) {
    return available.length === 1 ? available[0] : null;
  }
  const value = hint.trim().toLowerCase();
  const byName = available.filter(a => a.name.toLowerCase() === value || a.id.toLowerCase() === value);
  if (byName.length === 1) return byName[0];
  const byType = available.filter(a => a.type.toLowerCase().includes(value) || (value === "cash" && a.type === "Cash wallet"));
  if (byType.length === 1) return byType[0];
  const partial = available.filter(a => a.name.toLowerCase().includes(value));
  return partial.length === 1 ? partial[0] : null;
}

export function resolveAssistantIntent(db: Database, intent: AssistantIntent): { draft: AssistantDraft | null; question: string | null } {
  const account = findAccount(db, intent.accountHint);
  if (!account) return { draft: null, question: `Which account was it? Choose from ${db.accounts.map(a => a.name).join(", ")}.` };
  let toAccountId: string | null = null;
  if (intent.type === "transfer") {
    const destination = findAccount(db, intent.destinationHint, account.id);
    if (!destination || destination.currency !== account.currency) return { draft: null, question: "Which account received the transfer? It must use the same currency." };
    toAccountId = destination.id;
  }
  const hint = intent.categoryHint?.trim().toLowerCase() ?? "";
  const categoryName = ["fuel", "petrol", "garage", "gas", "travel"].includes(hint) ? "transport" : hint;
  const category = db.categories.find(c => c.id !== "transfer" && (
    c.id.toLowerCase() === categoryName || c.name.toLowerCase() === categoryName
  ));
  if (intent.type !== "transfer" && !category) return { draft: null, question: `Which category fits? Choose from ${db.categories.filter(c => c.id !== "transfer").map(c => c.name).join(", ")}.` };
  const draft: AssistantDraft = {
    type: intent.type,
    amount: intent.amount,
    accountId: account.id,
    toAccountId,
    categoryId: intent.type === "transfer" ? "transfer" : category!.id,
    description: intent.description,
    date: intent.date,
  };
  try {
    transactionFromAssistantDraft(db, draft, "preview");
    return { draft, question: null };
  } catch (error) {
    return { draft: null, question: (error as Error).message };
  }
}

export function transactionFromAssistantDraft(db: Database, draft: AssistantDraft, id: string): Transaction {
  const amount = minor(draft.amount);
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Enter a valid amount greater than zero.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date) || Number.isNaN(Date.parse(draft.date)) || new Date(draft.date).toISOString().slice(0, 10) !== draft.date) {
    throw new Error("Choose a valid transaction date.");
  }
  const account = db.accounts.find(a => a.id === draft.accountId);
  if (!account) throw new Error("Choose an existing account.");
  const description = draft.description.trim();
  if (!description || description.length > 120) throw new Error("Add a short description.");

  if (draft.type === "transfer") {
    const destination = db.accounts.find(a => a.id === draft.toAccountId);
    if (!destination || destination.id === account.id || destination.currency !== account.currency) {
      throw new Error("Choose a different destination account in the same currency.");
    }
    return { id, type: "transfer", amount, accountId: account.id, toAccountId: destination.id, categoryId: "transfer", description, date: draft.date };
  }

  const category = db.categories.find(c => c.id === draft.categoryId && c.id !== "transfer");
  if (!category) throw new Error("Choose an existing category.");
  return { id, type: draft.type, amount, accountId: account.id, categoryId: category.id, description, date: draft.date };
}
