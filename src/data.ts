import { isDatabase, type Category, type Database, type Transaction } from "./domain/database.ts";
export type { Currency, Transaction, Account, Category, Budget, Goal, Contribution, Bill, Preferences, Database } from "./domain/database.ts";
export { isDatabase };
export const uid = () => crypto.randomUUID();
export const categories: Category[] = [
  { id: "housing", name: "Housing", icon: "House", color: "#173f34" },
  {
    id: "groceries",
    name: "Groceries",
    icon: "ShoppingCart",
    color: "#b8d96a",
  },
  { id: "transport", name: "Transport", icon: "CarFront", color: "#819764" },
  { id: "utilities", name: "Utilities", icon: "Zap", color: "#a3b8a6" },
  {
    id: "entertainment",
    name: "Entertainment",
    icon: "Clapperboard",
    color: "#d5dfb6",
  },
  { id: "health", name: "Health", icon: "HeartPulse", color: "#c08e78" },
  {
    id: "subscriptions",
    name: "Subscriptions",
    icon: "Music2",
    color: "#5f8871",
  },
  {
    id: "education",
    name: "Education",
    icon: "GraduationCap",
    color: "#92a8a4",
  },
  { id: "personal", name: "Personal care", icon: "Sparkles", color: "#c4b49a" },
  { id: "other", name: "Other", icon: "Shapes", color: "#d5dacb" },
  { id: "salary", name: "Salary", icon: "BriefcaseBusiness", color: "#143d32" },
  { id: "freelance", name: "Freelance", icon: "Laptop", color: "#537664" },
  {
    id: "transfer",
    name: "Transfer",
    icon: "ArrowLeftRight",
    color: "#8b9b8b",
  },
];
export function createDemo(): Database {
  const rows: [string, string, number, string, string?][] = [
    ["2026-12-01", "Rent", 450000, "housing"],
    ["2026-12-02", "Woolworths", 42850, "groceries"],
    ["2026-12-03", "Engen", 65000, "transport"],
    ["2026-12-04", "City Power", 72000, "utilities"],
    ["2026-12-04", "The Daily Deli", 18500, "entertainment"],
    ["2026-12-05", "Checkers", 38700, "groceries"],
    ["2026-12-06", "Spotify", 9999, "subscriptions"],
    ["2026-12-07", "Clicks", 24900, "personal"],
    ["2026-12-08", "Uber", 14200, "transport"],
    ["2026-12-09", "Pick n Pay", 32650, "groceries"],
    ["2026-12-10", "Netflix", 18900, "subscriptions"],
    ["2026-12-11", "Vida e Caffè", 6800, "entertainment"],
    ["2026-12-12", "Dis-Chem", 21500, "health"],
    ["2026-12-13", "Woolworths", 29600, "groceries"],
    ["2026-12-14", "Engen", 55000, "transport"],
    ["2026-12-15", "Vodacom", 19900, "utilities"],
    ["2026-12-16", "Exclusive Books", 18000, "education"],
    ["2026-12-17", "Checkers", 27800, "groceries"],
    ["2026-12-18", "Nando’s", 16800, "entertainment"],
    ["2026-12-19", "Sorbet", 22000, "personal"],
    ["2026-12-20", "Uber", 9800, "transport"],
    ["2026-12-21", "Pick n Pay", 34100, "groceries"],
    ["2026-12-22", "Kauai", 12500, "entertainment"],
    ["2026-12-23", "Woolworths", 43100, "groceries"],
    ["2026-12-24", "Yoco market", 14500, "other", "cash"],
    ["2026-12-25", "The Daily Deli", 11900, "entertainment"],
    ["2026-12-26", "Woolworths", 42850, "groceries"],
    ["2026-12-26", "Spotify", 9999, "subscriptions"],
    ["2026-11-01", "Rent", 450000, "housing"],
    ["2026-11-08", "Groceries this month", 235000, "groceries"],
    ["2026-11-12", "Fuel & travel", 143500, "transport"],
    ["2026-11-16", "Electricity & data", 87000, "utilities"],
    ["2026-11-23", "Dining & leisure", 69000, "entertainment"],
    ["2026-11-25", "Other purchases", 101500, "other"],
  ];
  const transactions: Transaction[] = rows.map((r, i) => ({
    id: `tx-${i}`,
    date: r[0],
    description: r[1],
    amount: r[2],
    categoryId: r[3],
    accountId: r[4] || "main",
    type: "expense",
  }));
  transactions.push(
    {
      id: "salary-dec",
      type: "income",
      amount: 1850000,
      accountId: "main",
      categoryId: "salary",
      description: "Monthly salary",
      date: "2026-12-01",
    },
    {
      id: "salary-nov",
      type: "income",
      amount: 1850000,
      accountId: "main",
      categoryId: "salary",
      description: "Monthly salary",
      date: "2026-11-01",
    },
    {
      id: "save-1",
      type: "transfer",
      amount: 160000,
      accountId: "main",
      toAccountId: "savings",
      categoryId: "transfer",
      description: "Emergency fund contribution",
      date: "2026-12-03",
    },
    {
      id: "save-2",
      type: "transfer",
      amount: 85000,
      accountId: "main",
      toAccountId: "savings",
      categoryId: "transfer",
      description: "New laptop contribution",
      date: "2026-12-15",
    },
  );
  const allocations: [string, number][] = [
    ["housing", 500000],
    ["groceries", 250000],
    ["transport", 180000],
    ["utilities", 90000],
    ["entertainment", 80000],
    ["health", 50000],
    ["subscriptions", 35000],
    ["education", 30000],
    ["personal", 65000],
    ["other", 100000],
  ];
  return {
    version: 1,
    preferences: {
      name: "Allan",
      firstName: "Allan",
      currency: "ZAR",
      theme: "light",
      privacy: false,
      cycleDay: 1,
      incomeEstimate: 1850000,
      onboarded: false,
      demo: true,
      month: "2026-12",
      monthlyLimit: 1300000,
      limits: { ZAR: 1300000 },
    },
    categories: structuredClone(categories),
    accounts: [
      {
        id: "main",
        name: "Main account",
        type: "Bank account",
        openingBalance: -534652,
        currency: "ZAR",
      },
      {
        id: "savings",
        name: "Savings",
        type: "Savings account",
        openingBalance: 0,
        currency: "ZAR",
      },
      {
        id: "cash",
        name: "Cash wallet",
        type: "Cash wallet",
        openingBalance: 134500,
        currency: "ZAR",
      },
      {
        id: "credit",
        name: "Credit card",
        type: "Credit card",
        openingBalance: -88000,
        currency: "ZAR",
      },
    ],
    transactions,
    budgets: ["2026-11", "2026-12"].flatMap((month) =>
      allocations.map(([categoryId, amount]) => ({
        id: `${month}-${categoryId}`,
        month,
        categoryId,
        amount,
        currency: "ZAR",
      })),
    ),
    goals: [
      {
        id: "emergency",
        name: "Emergency fund",
        target: 1000000,
        date: "2027-03-31",
        accountId: "savings",
        icon: "ShieldCheck",
      },
      {
        id: "laptop",
        name: "New laptop",
        target: 1200000,
        date: "2027-06-30",
        accountId: "savings",
        icon: "Laptop",
      },
    ],
    contributions: [
      {
        id: "c1",
        goalId: "emergency",
        amount: 160000,
        date: "2026-12-03",
        transactionId: "save-1",
      },
      {
        id: "c2",
        goalId: "laptop",
        amount: 85000,
        date: "2026-12-15",
        transactionId: "save-2",
      },
    ],
    bills: [
      {
        id: "rent",
        name: "Rent",
        amount: 450000,
        categoryId: "housing",
        accountId: "main",
        due: "2027-01-01",
        frequency: "Monthly",
        paidOccurrences: [],
      },
      {
        id: "electricity",
        name: "Electricity",
        amount: 72000,
        categoryId: "utilities",
        accountId: "main",
        due: "2027-01-04",
        frequency: "Monthly",
        paidOccurrences: [],
      },
      {
        id: "spotify",
        name: "Spotify",
        amount: 9999,
        categoryId: "subscriptions",
        accountId: "main",
        due: "2027-01-06",
        frequency: "Monthly",
        paidOccurrences: [],
      },
      {
        id: "netflix",
        name: "Netflix",
        amount: 18900,
        categoryId: "entertainment",
        accountId: "main",
        due: "2026-12-10",
        frequency: "Monthly",
        paidOccurrences: ["2026-12-10"],
      },
    ],
  };
}
export interface DataRepository {
  load(): Database;
  save(data: Database): void;
}
export class LocalRepository implements DataRepository {
  private key = "fts-personal-v1";
  load(): Database {
    try {
      const value = localStorage.getItem(this.key);
      if (value) {
        const parsed = JSON.parse(value);
        if (isDatabase(parsed)) return parsed;
      }
    } catch {}
    return createDemo();
  }
  save(data: Database) {
    localStorage.setItem(this.key, JSON.stringify(data));
  }
}
