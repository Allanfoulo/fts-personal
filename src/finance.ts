import type { Database, Transaction, Currency } from "./domain/database.ts";
export function money(
  amount: number,
  currency: Currency = "ZAR",
  decimals = true,
  locale = "en-GB",
) {
  if (currency === "LSL") {
    const value = new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals ? 2 : 0,
      maximumFractionDigits: decimals ? 2 : 0,
    }).format(Math.abs(amount) / 100);
    return `${amount < 0 ? "-" : ""}M${value}`;
  }
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(amount / 100);
}
export function minor(value: string): number {
  if (!/^\d+(\.\d{0,2})?$/.test(value.trim())) return NaN;
  const [whole, fraction = ""] = value.trim().split(".");
  const n = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(n) ? n : NaN;
}
export function accountBalance(db: Database, id: string) {
  return (
    (db.accounts.find((a) => a.id === id)?.openingBalance || 0) +
    db.transactions.reduce(
      (sum, t) =>
        sum +
        (t.accountId === id
          ? t.type === "income"
            ? t.amount
            : -t.amount
          : 0) +
        (t.type === "transfer" && t.toAccountId === id ? t.amount : 0),
      0,
    )
  );
}
export function inCurrency(db: Database, t: Transaction, currency: Currency) {
  return db.accounts.find((a) => a.id === t.accountId)?.currency === currency;
}
export function periodBounds(month: string, cycleDay = 1) {
  const [y, m] = month.split("-").map(Number);
  const start = `${month}-${String(cycleDay).padStart(2, "0")}`;
  const next = new Date(Date.UTC(y, m, cycleDay));
  return { start, end: next.toISOString().slice(0, 10) };
}
export function periodTransactions(
  db: Database,
  month: string,
  currency: Currency = db.preferences.currency,
) {
  const { start, end } = periodBounds(month, db.preferences.cycleDay);
  return db.transactions.filter(
    (t) => t.date >= start && t.date < end && inCurrency(db, t, currency),
  );
}
export function totals(transactions: Transaction[]) {
  return transactions.reduce(
    (s, t) => {
      if (t.type === "expense") s.spent += t.amount;
      if (t.type === "income") s.income += t.amount;
      return s;
    },
    { income: 0, spent: 0 },
  );
}
export function cumulativeSpending(
  transactions: Transaction[],
  month: string,
  cycleDay = 1,
) {
  const { start, end } = periodBounds(month, cycleDay);
  const count = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.parse(start) + i * 86400000)
      .toISOString()
      .slice(0, 10);
    return {
      date,
      amount: transactions
        .filter(
          (t) => t.type === "expense" && t.date >= start && t.date <= date,
        )
        .reduce((sum, t) => sum + t.amount, 0),
    };
  });
}
export function spendFor(transactions: Transaction[], categoryId: string) {
  return transactions
    .filter((t) => t.type === "expense" && t.categoryId === categoryId)
    .reduce((s, t) => s + t.amount, 0);
}
export function nextDue(due: string, frequency: string) {
  const date = new Date(due + "T12:00:00Z");
  if (frequency === "Weekly") date.setUTCDate(date.getUTCDate() + 7);
  else if (frequency === "Yearly") {
    const month = date.getUTCMonth();
    date.setUTCFullYear(date.getUTCFullYear() + 1);
    if (date.getUTCMonth() !== month) date.setUTCDate(0);
  } else {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + 1);
    const last = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate();
    date.setUTCDate(Math.min(day, last));
  }
  return date.toISOString().slice(0, 10);
}
export function recordBillPayment(
  db: Database,
  billId: string,
  occurrence: string,
  createExpense: boolean,
) {
  const bill = db.bills.find((b) => b.id === billId);
  if (
    !bill ||
    bill.due !== occurrence ||
    bill.paidOccurrences.includes(occurrence)
  )
    return false;
  const key = `${bill.id}:${occurrence}`;
  if (createExpense && !db.transactions.some((t) => t.recurringKey === key))
    db.transactions.push({
      id: crypto.randomUUID(),
      type: "expense",
      amount: bill.amount,
      categoryId: bill.categoryId,
      accountId: bill.accountId,
      date: occurrence,
      description: bill.name,
      recurringKey: key,
    });
  bill.paidOccurrences.push(occurrence);
  bill.due = nextDue(occurrence, bill.frequency);
  return true;
}
export const csvHeaders = [
  "id",
  "date",
  "type",
  "description",
  "amount",
  "currency",
  "account",
  "to_account",
  "category",
  "notes",
];
const csvCell = (v: unknown) =>
  '"' + String(v ?? "").replaceAll('"', '""') + '"';
export function exportCSV(db: Database) {
  return [
    csvHeaders.map(csvCell).join(","),
    ...db.transactions.map((t) =>
      [
        t.id,
        t.date,
        t.type,
        t.description,
        (t.amount / 100).toFixed(2),
        db.accounts.find((a) => a.id === t.accountId)?.currency,
        db.accounts.find((a) => a.id === t.accountId)?.name,
        db.accounts.find((a) => a.id === t.toAccountId)?.name,
        db.categories.find((c) => c.id === t.categoryId)?.name,
        t.notes,
      ]
        .map(csvCell)
        .join(","),
    ),
  ].join("\r\n");
}
export function parseCSV(input: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (c === '"') {
      if (quoted && input[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && input[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (quoted) throw new Error("The CSV contains an unclosed quotation mark.");
  row.push(cell);
  if (row.some(Boolean)) rows.push(row);
  return rows;
}
export function importCSV(db: Database, input: string) {
  const rows = parseCSV(input.replace(/^\uFEFF/, ""));
  if (!rows.length) throw new Error("The CSV is empty.");
  const headers = rows.shift()!.map((s) => s.trim().toLowerCase());
  for (const required of [
    "date",
    "type",
    "description",
    "amount",
    "currency",
    "account",
    "category",
  ])
    if (!headers.includes(required))
      throw new Error(
        `Missing column: ${required}. Use the exported CSV as your template.`,
      );
  const result: Transaction[] = [];
  let skipped = 0;
  for (const [i, row] of rows.entries()) {
    const get = (k: string) => row[headers.indexOf(k)]?.trim() || "";
    const account = db.accounts.find(
      (a) => a.name.toLowerCase() === get("account").toLowerCase(),
    );
    const to = db.accounts.find(
      (a) => a.name.toLowerCase() === get("to_account").toLowerCase(),
    );
    const cat = db.categories.find(
      (c) => c.name.toLowerCase() === get("category").toLowerCase(),
    );
    const amount = minor(get("amount"));
    const type = get("type");
    const date = get("date");
    if (
      !account ||
      !cat ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !["expense", "income", "transfer"].includes(type) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      get("currency") !== account.currency ||
      (type === "transfer" &&
        (!to || to.id === account.id || to.currency !== account.currency))
    )
      throw new Error(
        `Row ${i + 2}: check the amount, date, type, currency, account and category. Transfers need a different account in the same currency.`,
      );
    const id = get("id") || crypto.randomUUID();
    if (
      db.transactions.some((t) => t.id === id) ||
      result.some((t) => t.id === id)
    ) {
      skipped++;
      continue;
    }
    result.push({
      id,
      date,
      type: type as Transaction["type"],
      description: get("description") || cat.name,
      amount,
      accountId: account.id,
      toAccountId: type === "transfer" ? to!.id : undefined,
      categoryId: cat.id,
      notes: get("notes"),
    });
  }
  return { transactions: result, skipped };
}
