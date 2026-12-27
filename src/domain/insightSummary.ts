import type { Database } from "./database.ts";
import { periodTransactions, spendFor, totals } from "../finance.ts";

export type InsightFacts = {
  hasActivity: boolean;
  largestCategory: string | null;
  spendingTrend: "higher" | "lower" | "steady" | "noPreviousPeriod";
  nearLimitCategories: string[];
  billsDueSoon: number;
  privacy: boolean;
};

export function insightFacts(db: Database, month: string, now = new Date()): InsightFacts {
  const current = periodTransactions(db, month);
  const currentTotals = totals(current);
  const priorDate = new Date(`${month}-02T12:00:00Z`);
  priorDate.setUTCMonth(priorDate.getUTCMonth() - 1);
  const prior = periodTransactions(db, priorDate.toISOString().slice(0, 7));
  const priorSpent = totals(prior).spent;
  const categorySpending = db.categories
    .map(category => ({ name: category.name, amount: spendFor(current, category.id), id: category.id }))
    .filter(category => category.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const budgets = db.budgets.filter(budget => budget.month === month && budget.currency === db.preferences.currency);
  const nearLimitCategories = budgets
    .filter(budget => budget.amount > 0 && spendFor(current, budget.categoryId) / budget.amount >= 0.8)
    .map(budget => db.categories.find(category => category.id === budget.categoryId)?.name)
    .filter((name): name is string => Boolean(name))
    .slice(0, 3);
  const today = now.toISOString().slice(0, 10);
  const inSevenDays = new Date(now.getTime() + 7 * 86400000).toISOString().slice(0, 10);
  const billsDueSoon = db.bills.filter(bill =>
    db.accounts.find(account => account.id === bill.accountId)?.currency === db.preferences.currency &&
    !bill.paidOccurrences.includes(bill.due) &&
    bill.due >= today && bill.due <= inSevenDays,
  ).length;
  const spendingTrend = priorSpent === 0 ? "noPreviousPeriod"
    : currentTotals.spent > priorSpent * 1.05 ? "higher"
    : currentTotals.spent < priorSpent * 0.95 ? "lower" : "steady";
  return {
    hasActivity: current.length > 0,
    largestCategory: categorySpending[0]?.name ?? null,
    spendingTrend,
    nearLimitCategories,
    billsDueSoon,
    privacy: db.preferences.privacy,
  };
}

export function insightOptions(facts: InsightFacts): Array<{ id: string; text: string }> {
  if (!facts.hasActivity) return [{ id: "start", text: "Record a transaction to see a small insight about your money." }];
  const options: Array<{ id: string; text: string }> = [];
  if (facts.nearLimitCategories.length) options.push({ id: "budget", text: `${facts.nearLimitCategories[0]} is close to its planned limit this period.` });
  if (facts.billsDueSoon) options.push({ id: "bills", text: "You have bills approaching soon. Your bills page has the details." });
  if (facts.largestCategory) options.push({ id: "category", text: `${facts.largestCategory} is your largest recorded expense category this period.` });
  if (facts.spendingTrend === "higher") options.push({ id: "trend", text: "Recorded spending is higher than in the previous period." });
  if (facts.spendingTrend === "lower") options.push({ id: "trend", text: "Recorded spending is lower than in the previous period." });
  return options.length ? options : [{ id: "overview", text: "Your Money Map is ready to explore." }];
}

export function calculatedInsight(facts: InsightFacts): string {
  return insightOptions(facts)[0].text;
}
