export type Currency = "ZAR" | "LSL" | "USD" | "GBP" | "EUR";
export type Transaction = {
  id: string;
  type: "expense" | "income" | "transfer";
  amount: number;
  accountId: string;
  toAccountId?: string;
  categoryId: string;
  description: string;
  date: string;
  notes?: string;
  recurringKey?: string;
};
export type Account = {
  id: string;
  name: string;
  type:
    | "Bank account"
    | "Cash wallet"
    | "Savings account"
    | "Credit card"
    | "Digital wallet";
  openingBalance: number;
  currency: Currency;
};
export type Category = {
  id: string;
  name: string;
  icon: string;
  color: string;
};
export type Budget = {
  id: string;
  month: string;
  categoryId: string;
  amount: number;
  currency: Currency;
};
export type Goal = {
  id: string;
  name: string;
  target: number;
  date: string;
  accountId: string;
  icon: string;
};
export type Contribution = {
  id: string;
  goalId: string;
  amount: number;
  date: string;
  transactionId?: string;
};
export type Bill = {
  id: string;
  name: string;
  amount: number;
  categoryId: string;
  accountId: string;
  due: string;
  frequency: "Monthly" | "Weekly" | "Yearly";
  paidOccurrences: string[];
};
export type Preferences = {
  name: string;
  firstName?: string;
  lastName?: string;
  preferredName?: string;
  currency: Currency;
  theme: "light" | "dark" | "system";
  privacy: boolean;
  cycleDay: number;
  incomeEstimate: number;
  onboarded: boolean;
  demo: boolean;
  month: string;
  monthlyLimit: number;
  limits?: Record<string, number>;
  numberFormat?: "en-GB" | "en-ZA";
};
export type Database = {
  version: 1;
  preferences: Preferences;
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  goals: Goal[];
  contributions: Contribution[];
  bills: Bill[];
};
export function isDatabase(d: unknown): d is Database {
  try {
    if (!d || typeof d !== "object") return false;
    const v = d as Database;
    const p = v.preferences;
    const currencies = ["ZAR", "LSL", "USD", "GBP", "EUR"];
    const text = (s: unknown) => typeof s === "string" && s.length > 0;
    const profileText = (s: unknown, required = false) =>
      s === undefined ||
      (typeof s === "string" && s.length <= 80 &&
        s === s.trim() && (!required || s.length > 0));
    const nonnegative = (n: unknown) =>
      Number.isSafeInteger(n) && Number(n) >= 0;
    const positive = (n: unknown) => Number.isSafeInteger(n) && Number(n) > 0;
    const date = (s: string) =>
      /^\d{4}-\d{2}-\d{2}$/.test(s) &&
      !Number.isNaN(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s;
    const arrays = [
      v.accounts,
      v.transactions,
      v.categories,
      v.budgets,
      v.goals,
      v.contributions,
      v.bills,
    ];
    if (
      v.version !== 1 ||
      !p ||
      !text(p.name) ||
      !profileText(p.firstName, true) ||
      !profileText(p.lastName) ||
      !profileText(p.preferredName) ||
      !currencies.includes(p.currency) ||
      !["light", "dark", "system"].includes(p.theme) ||
      typeof p.privacy !== "boolean" ||
      !Number.isInteger(p.cycleDay) ||
      p.cycleDay < 1 ||
      p.cycleDay > 28 ||
      !nonnegative(p.incomeEstimate) ||
      !nonnegative(p.monthlyLimit) ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(p.month) ||
      !arrays.every(
        (a) =>
          Array.isArray(a) &&
          a.every((x) => x && typeof x === "object" && text(x.id)) &&
          new Set(a.map((x) => x.id)).size === a.length,
      )
    )
      return false;
    if (
      (p.numberFormat && !["en-GB", "en-ZA"].includes(p.numberFormat)) ||
      (p.limits &&
        !Object.entries(p.limits).every(
          ([key, value]) => currencies.includes(key) && nonnegative(value),
        ))
    )
      return false;
    const hasAccount = (id: string) => v.accounts.some((a) => a.id === id);
    const hasCategory = (id: string) => v.categories.some((c) => c.id === id);
    return (
      v.accounts.every(
        (a) =>
          text(a.name) &&
          [
            "Bank account",
            "Cash wallet",
            "Savings account",
            "Credit card",
            "Digital wallet",
          ].includes(a.type) &&
          Number.isSafeInteger(a.openingBalance) &&
          currencies.includes(a.currency),
      ) &&
      v.categories.every(
        (c) => text(c.name) && text(c.icon) && /^#[0-9a-f]{6}$/i.test(c.color),
      ) &&
      v.transactions.every(
        (t) =>
          text(t.description) &&
          positive(t.amount) &&
          date(t.date) &&
          ["expense", "income", "transfer"].includes(t.type) &&
          hasAccount(t.accountId) &&
          hasCategory(t.categoryId) &&
          (t.type !== "transfer" ||
            (t.toAccountId !== t.accountId &&
              v.accounts.some(
                (a) =>
                  a.id === t.toAccountId &&
                  a.currency ===
                    v.accounts.find((b) => b.id === t.accountId)?.currency,
              ))),
      ) &&
      v.budgets.every(
        (b) =>
          nonnegative(b.amount) &&
          hasCategory(b.categoryId) &&
          /^\d{4}-(0[1-9]|1[0-2])$/.test(b.month) &&
          currencies.includes(b.currency),
      ) &&
      v.goals.every(
        (g) =>
          text(g.name) &&
          positive(g.target) &&
          date(g.date) &&
          hasAccount(g.accountId) &&
          text(g.icon),
      ) &&
      v.contributions.every(
        (c) =>
          positive(c.amount) &&
          date(c.date) &&
          v.goals.some((g) => g.id === c.goalId) &&
          (!c.transactionId ||
            v.transactions.some(
              (t) =>
                t.id === c.transactionId &&
                t.type === "transfer" &&
                t.amount === c.amount &&
                t.toAccountId ===
                  v.goals.find((g) => g.id === c.goalId)?.accountId,
            )),
      ) &&
      v.bills.every(
        (b) =>
          text(b.name) &&
          positive(b.amount) &&
          date(b.due) &&
          hasAccount(b.accountId) &&
          hasCategory(b.categoryId) &&
          ["Weekly", "Monthly", "Yearly"].includes(b.frequency) &&
          Array.isArray(b.paidOccurrences) &&
          b.paidOccurrences.every(date),
      )
    );
  } catch {
    return false;
  }
}
