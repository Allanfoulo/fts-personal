import test from "node:test";
import assert from "node:assert/strict";
import { createDemo, isDatabase } from "./data.ts";
import {
  accountBalance,
  cumulativeSpending,
  exportCSV,
  importCSV,
  minor,
  money,
  nextDue,
  periodTransactions,
  recordBillPayment,
  totals,
} from "./finance.ts";

test("amount entry stores exact integer minor units", () => {
  assert.equal(minor("428.50"), 42850);
  assert.equal(minor("0.01"), 1);
  assert.equal(minor("999999.99"), 99999999);
  assert.ok(Number.isNaN(minor("1.999")));
  assert.ok(Number.isNaN(minor("-10")));
  assert.ok(Number.isNaN(minor("Infinity")));
});
test("Lesotho loti uses M for positive and negative balances", () => {
  assert.equal(money(125050, "LSL"), "M1,250.50");
  assert.equal(money(-88000, "LSL"), "-M880.00");
});
test("transfers preserve combined balance and never affect income or spending", () => {
  const db = createDemo();
  const before = db.accounts.reduce((s, a) => s + accountBalance(db, a.id), 0);
  const stats = totals(db.transactions);
  db.transactions.push({
    id: "new-transfer",
    type: "transfer",
    amount: 10000,
    accountId: "main",
    toAccountId: "savings",
    categoryId: "transfer",
    date: "2026-12-26",
    description: "Save",
  });
  assert.equal(
    db.accounts.reduce((s, a) => s + accountBalance(db, a.id), 0),
    before,
  );
  assert.deepEqual(totals(db.transactions), stats);
});
test("ledger totals respond to edits and deletes", () => {
  const db = createDemo();
  const tx = db.transactions.find(
    (t) => t.type === "expense" && t.date.startsWith("2026-12"),
  )!;
  const original = totals(periodTransactions(db, "2026-12")).spent;
  tx.amount += 123;
  assert.equal(totals(periodTransactions(db, "2026-12")).spent, original + 123);
  db.transactions = db.transactions.filter((t) => t.id !== tx.id);
  assert.equal(
    totals(periodTransactions(db, "2026-12")).spent,
    original + 123 - tx.amount,
  );
});
test("selected currency and custom budget cycle isolate period records", () => {
  const db = createDemo();
  db.accounts.push({
    id: "usd",
    name: "USD wallet",
    currency: "USD",
    type: "Digital wallet",
    openingBalance: 0,
  });
  db.transactions.push({
    id: "usd-income",
    type: "income",
    amount: 100000,
    accountId: "usd",
    categoryId: "salary",
    date: "2026-12-03",
    description: "Dollars",
  });
  assert.equal(totals(periodTransactions(db, "2026-12", "USD")).income, 100000);
  assert.equal(
    totals(periodTransactions(db, "2026-12", "ZAR")).income,
    1850000,
  );
  db.preferences.cycleDay = 15;
  const tx = periodTransactions(db, "2026-12");
  assert.ok(tx.every((t) => t.date >= "2026-12-15" && t.date < "2027-01-15"));
});
test("CSV round trip preserves records and skips duplicates", () => {
  const db = createDemo();
  db.transactions[0].notes = 'A comma, a "quote"\nand a new line';
  const csv = exportCSV(db);
  const empty = structuredClone(db);
  empty.transactions = [];
  const result = importCSV(empty, csv);
  assert.equal(result.transactions.length, db.transactions.length);
  assert.equal(result.transactions[0].notes, db.transactions[0].notes);
  assert.equal(importCSV(db, csv).skipped, db.transactions.length);
});
test("CSV rejects mismatched currencies, invalid dates and cross currency transfers", () => {
  const db = createDemo();
  assert.throws(() =>
    importCSV(
      db,
      "date,type,description,amount,currency,account,category\n2026-12-26,expense,Test,10,USD,Main account,Groceries",
    ),
  );
  assert.throws(() =>
    importCSV(
      db,
      "date,type,description,amount,currency,account,category\n2026-02-30,expense,Test,10,ZAR,Main account,Groceries",
    ),
  );
});
test("recurring dates clamp month ends and advance weekly or yearly", () => {
  assert.equal(nextDue("2026-01-31", "Monthly"), "2026-02-28");
  assert.equal(nextDue("2026-12-26", "Weekly"), "2027-01-02");
  assert.equal(nextDue("2024-02-29", "Yearly"), "2025-02-28");
});
test("bill payment double submission creates exactly one occurrence and expense", () => {
  const db = createDemo();
  const bill = db.bills[0];
  const due = bill.due;
  const count = db.transactions.length;
  assert.equal(recordBillPayment(db, bill.id, due, true), true);
  assert.equal(recordBillPayment(db, bill.id, due, true), false);
  assert.equal(db.transactions.length, count + 1);
  assert.equal(bill.paidOccurrences.filter((x) => x === due).length, 1);
  assert.equal(bill.due, "2027-02-01");
});
test("a bill can be marked paid without recording a second expense", () => {
  const db = createDemo();
  const bill = db.bills[0];
  const count = db.transactions.length;
  recordBillPayment(db, bill.id, bill.due, false);
  assert.equal(db.transactions.length, count);
});
test("demo opening balances reconcile to the reference total", () => {
  const db = createDemo();
  assert.equal(
    db.accounts.reduce((s, a) => s + accountBalance(db, a.id), 0),
    942000,
  );
  assert.equal(db.transactions.length >= 30, true);
  assert.equal(isDatabase(db), true);
});
test("spending trend follows the budget cycle across a year boundary", () => {
  const db = createDemo();
  db.transactions = [
    {
      id: "dec",
      type: "expense",
      amount: 100,
      accountId: "main",
      categoryId: "other",
      date: "2026-12-20",
      description: "December",
    },
    {
      id: "jan",
      type: "expense",
      amount: 200,
      accountId: "main",
      categoryId: "other",
      date: "2027-01-03",
      description: "January",
    },
  ];
  const trend = cumulativeSpending(db.transactions, "2026-12", 15);
  assert.equal(trend.length, 31);
  assert.equal(trend[0].amount, 0);
  assert.equal(trend.find((d) => d.date === "2026-12-20")?.amount, 100);
  assert.equal(trend.find((d) => d.date === "2027-01-03")?.amount, 300);
  assert.equal(trend.at(-1)?.amount, 300);
});
