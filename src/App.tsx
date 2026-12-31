import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Bill, Database, Goal, Transaction } from "./data";
import { isDatabase, LocalRepository } from "./data";
import {
  accountBalance,
  cumulativeSpending,
  exportCSV,
  importCSV,
  inCurrency,
  money,
  nextDue,
  periodTransactions,
  recordBillPayment,
  spendFor,
  totals,
} from "./finance";
import { accountIcons, BadgeIcon, Empty, Icon, Progress } from "./ui";
import { FormSheet, type Modal } from "./Forms";
import { homeGreeting, profileDetails, profileFullName } from "./domain/profile";
const AssistantChat = lazy(() => import("./AssistantChat"));

const repository = new LocalRepository();
const mainNav = [
  ["home", "House", "Overview"],
  ["transactions", "ArrowLeftRight", "Transactions"],
  ["budgets", "ChartNoAxesCombined", "Budgets"],
  ["insights", "ChartPie", "Money Map"],
];
const moreNav = [
  ["accounts", "Wallet", "Accounts"],
  ["goals", "Goal", "Savings goals"],
  ["bills", "CalendarDays", "Bills & subscriptions"],
  ["assistant", "Sparkles", "Money assistant"],
];
const titles: Record<string, string> = {
  home: "Overview",
  transactions: "Transactions",
  budgets: "Budgets",
  insights: "Money Map",
  accounts: "Accounts",
  goals: "Savings goals",
  bills: "Bills & subscriptions",
  assistant: "Money assistant",
  settings: "Settings",
};
const monthLabel = (month: string) =>
  new Date(month + "-02T12:00:00").toLocaleDateString("en-ZA", {
    month: "long",
    year: "numeric",
  });
export function download(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
const today = new Date().toLocaleDateString("en-CA");

export default function App({ initialData, persist, signedIn, signOut, accountSettings, aiInsight, offlineSession, syncNotice, onExportPending }: { initialData?: Database; persist?: (data: Database, previous: Database) => Promise<void>; signedIn?: boolean; signOut?: () => void; accountSettings?: ReactNode; aiInsight?: (privacy: boolean) => ReactNode; offlineSession?: boolean; syncNotice?: string; onExportPending?: () => void }) {
  const assistantAvailable = Boolean(signedIn && !offlineSession && (import.meta.env.DEV || import.meta.env.VITE_ASSISTANT_ENABLED === "true"));
  const [db, setDb] = useState<Database>(() => initialData ?? repository.load());
  const previousData = useRef(db);
  const [page, setPage] = useState("home");
  const [modal, setModal] = useState<Modal | null>(null);
  const [toast, setToast] = useState("");
  const [storageError, setStorageError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [range, setRange] = useState("month");
  const [custom, setCustom] = useState({ start: "2026-12-01", end: today });
  const [billTab, setBillTab] = useState("upcoming");
  const [categorySearch, setCategorySearch] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const backupRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (previousData.current === db) return;
    const previous = previousData.current;
    previousData.current = db;
    if (persist) {
      persist(db, previous).then(() => setStorageError("")).catch((error) => setStorageError((error as Error).message));
      return;
    }
    try {
      repository.save(db);
      setStorageError("");
    } catch {
      setStorageError(
        "Your changes could not be saved. Export a backup before closing this tab.",
      );
    }
  }, [db, persist]);
  useEffect(() => {
    const m = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      (document.documentElement.dataset.theme =
        db.preferences.theme === "system"
          ? m.matches
            ? "dark"
            : "light"
          : db.preferences.theme);
    apply();
    m.addEventListener("change", apply);
    return () => m.removeEventListener("change", apply);
  }, [db.preferences.theme]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 4500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  const update = (fn: (d: Database) => void) =>
    setDb((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
  const notify = (message: string) => setToast(message);
  const navigate = (p: string) => {
    setPage(p);
    setAccountFilter("all");
    setSearch("");
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const currency = db.preferences.currency,
    month = db.preferences.month;
  const fullName = profileFullName(db.preferences);
  const avatarLetter = profileDetails(db.preferences).firstName.slice(0, 1).toUpperCase() || "P";
  const fmt = (n: number, decimals = true) =>
    db.preferences.privacy
      ? "••••••"
      : money(n, currency, decimals, db.preferences.numberFormat);
  const period = useMemo(() => {
    let tx = periodTransactions(db, month);
    if (range === "week" && page === "home") {
      const end =
        month === today.slice(0, 7)
          ? today
          : `${month}-${new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()}`;
      const start = new Date(end + "T12:00:00Z");
      start.setUTCDate(start.getUTCDate() - 6);
      tx = db.transactions.filter(
        (t) =>
          inCurrency(db, t, currency) &&
          t.date >= start.toISOString().slice(0, 10) &&
          t.date <= end,
      );
    }
    if (range === "custom" && page === "home")
      tx = db.transactions.filter(
        (t) =>
          inCurrency(db, t, currency) &&
          t.date >= custom.start &&
          t.date <= custom.end,
      );
    return tx;
  }, [db, month, range, custom, currency, page]);
  const monthTx = periodTransactions(db, month);
  const stats = totals(period);
  const monthStats = totals(monthTx);
  const balance = db.accounts
    .filter((a) => a.currency === currency)
    .reduce((s, a) => s + accountBalance(db, a.id), 0);
  const budgets = db.budgets.filter(
    (b) => b.month === month && b.currency === currency,
  );
  const limit =
    db.preferences.limits?.[currency] ??
    (currency === "ZAR" ? db.preferences.monthlyLimit : 0);
  const budgetPercent = limit ? (monthStats.spent / limit) * 100 : 0;
  const categorySpending = db.categories
    .map((c) => ({ ...c, spent: spendFor(period, c.id) }))
    .filter((c) => c.spent > 0)
    .sort((a, b) => b.spent - a.spent);
  const recurring = db.bills.filter(
    (b) => db.accounts.find((a) => a.id === b.accountId)?.currency === currency,
  );
  const upcoming = recurring
    .filter((b) => !b.paidOccurrences.includes(b.due))
    .sort((a, b) => a.due.localeCompare(b.due));
  const recent = [...period].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id),
  );
  const filtered = recent.filter(
    (t) =>
      (filter === "all" || t.type === filter) &&
      (accountFilter === "all" ||
        t.accountId === accountFilter ||
        t.toAccountId === accountFilter) &&
      `${t.description} ${t.notes || ""} ${db.categories.find((c) => c.id === t.categoryId)?.name}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const previousMonth = (() => {
    const d = new Date(month + "-02T12:00:00Z");
    d.setUTCMonth(d.getUTCMonth() - 1);
    return d.toISOString().slice(0, 7);
  })();
  const prevStats = totals(periodTransactions(db, previousMonth));
  const transportation = spendFor(monthTx, "transport");
  const transportBudget =
    budgets.find((b) => b.categoryId === "transport")?.amount || 0;
  const topInsight =
    transportBudget && transportation / transportBudget >= 0.8
      ? {
          icon: "CarFront",
          title: "A little room for the road.",
          text: `You’ve used ${Math.round((transportation / transportBudget) * 100)}% of your transport budget. ${fmt(Math.max(0, transportBudget - transportation), false)} is still available.`,
          page: "budgets",
        }
      : {
          icon: "Lightbulb",
          title: "Your month, a little clearer.",
          text: `${upcoming.length} recurring payments are coming up. Set a little aside for what’s next.`,
          page: "bills",
        };
  const paidBill = (bill: Bill, createTransaction: boolean) => {
    update((d) => {
      recordBillPayment(d, bill.id, bill.due, createTransaction);
    });
    notify(
      createTransaction
        ? "Bill paid and expense recorded."
        : "Bill marked paid. No expense created.",
    );
    setModal(null);
  };
  const transactionRow = (t: Transaction) => {
    const cat = db.categories.find((c) => c.id === t.categoryId);
    return (
      <button
        className="transaction-row"
        key={t.id}
        onClick={() => setModal({ kind: "transaction", item: t })}
      >
        <BadgeIcon
          name={
            t.type === "income"
              ? "ArrowDownLeft"
              : t.type === "transfer"
                ? "ArrowLeftRight"
                : cat?.icon || "Shapes"
          }
          className={t.type === "income" ? "income-icon" : ""}
        />
        <span className="row-description">
          <strong>{t.description}</strong>
          <small>
            {cat?.name} <span className="dot">·</span>{" "}
            {db.accounts.find((a) => a.id === t.accountId)?.name}
          </small>
        </span>
        <span
          className={`transaction-amount ${t.type === "income" ? "positive" : ""}`}
        >
          {t.type === "income" ? "+" : t.type === "expense" ? "−" : ""}
          {fmt(t.amount)}
          <small>
            {t.type === "transfer"
              ? "Transfer"
              : new Date(t.date + "T12:00:00").toLocaleDateString("en-ZA", {
                  day: "numeric",
                  month: "short",
                })}
          </small>
        </span>
        <Icon name="ChevronRight" size={16} className="row-chevron" />
      </button>
    );
  };
  const budgetRow = (b: (typeof budgets)[number], compact = false) => {
    const cat = db.categories.find((c) => c.id === b.categoryId);
    const spent = spendFor(monthTx, b.categoryId);
    const percent = b.amount ? (spent / b.amount) * 100 : spent ? 100 : 0;
    return (
      <button
        className={`budget-row ${compact ? "compact" : ""}`}
        key={b.id}
        onClick={() => setModal({ kind: "budget", item: b })}
      >
        <BadgeIcon name={cat?.icon || "Shapes"} />
        <span className="budget-details">
          <span className="spread">
            <strong>{cat?.name}</strong>
            <span className={percent >= 90 ? "terracotta" : ""}>
              {fmt(Math.abs(b.amount - spent), false)}{" "}
              {spent > b.amount ? "over" : "left"}
            </span>
          </span>
          <span className="budget-sub">
            {fmt(spent, false)} <span>of {fmt(b.amount, false)}</span>
          </span>
          <span className="progress-line">
            <Progress value={percent} warning={percent >= 90} />
            <small>{Math.round(percent)}%</small>
          </span>
        </span>
      </button>
    );
  };
  const goalCard = (g: Goal, compact = false) => {
    const amount = db.contributions
      .filter((c) => c.goalId === g.id)
      .reduce((s, c) => s + c.amount, 0);
    const account = db.accounts.find((a) => a.id === g.accountId);
    const goalFmt = (n: number) =>
      db.preferences.privacy
        ? "••••"
        : money(
            n,
            account?.currency || currency,
            false,
            db.preferences.numberFormat,
          );
    return (
      <div className={`goal-card ${compact ? "compact" : ""}`} key={g.id}>
        <div className="spread">
          <BadgeIcon name={g.icon} />
          <button
            className="icon-button"
            aria-label={`Edit ${g.name}`}
            onClick={() => setModal({ kind: "goal", item: g })}
          >
            <Icon name="Ellipsis" />
          </button>
        </div>
        <h3>{g.name}</h3>
        <p>
          <strong>{goalFmt(amount)}</strong> <span>of {goalFmt(g.target)}</span>
        </p>
        <Progress value={(amount / g.target) * 100} />
        <div className="spread goal-bottom">
          <small>{Math.round((amount / g.target) * 100)}% saved</small>
          <small>
            {new Date(g.date + "T12:00:00").toLocaleDateString("en-ZA", {
              month: "short",
              year: "numeric",
            })}
          </small>
        </div>
        {!compact && (
          <button
            className="button secondary full"
            onClick={() => setModal({ kind: "contribution", item: g })}
          >
            <Icon name="Plus" size={17} />
            Add contribution
          </button>
        )}
      </div>
    );
  };
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <a
          href="#home"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            navigate("home");
          }}
        >
          <span className="brand-mark">
            FT<span>$</span>
          </span>
          <span>
            FT$ Personal<small>FOLLOW THE MONEY</small>
          </span>
        </a>
        <div className="workspace-label">YOUR WORKSPACE</div>
        <nav aria-label="Main navigation">
          {mainNav.map(([key, icon, label]) => (
            <button
              key={key}
              className={`nav-item ${page === key ? "active" : ""}`}
              aria-current={page === key ? "page" : undefined}
              onClick={() => navigate(key)}
            >
              <Icon name={icon} />
              {label}
              {page === key && <span className="active-dot" />}
            </button>
          ))}
        </nav>
        <div className="nav-divider" />
        <div className="workspace-label">YOUR MONEY</div>
        <nav aria-label="Money tools">
          {moreNav.filter(([key]) => key !== "assistant" || assistantAvailable).map(([key, icon, label]) => (
            <button
              key={key}
              className={`nav-item ${page === key ? "active" : ""}`}
              onClick={() => navigate(key)}
            >
              <Icon name={icon} />
              {label}
              {key === "bills" && (
                <span className="nav-count">{upcoming.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-note">
            <Icon name="ShieldCheck" size={19} />
            <span>
              Your money. Your space.<small>Stored on this device.</small>
            </span>
          </div>
          <button
            className={`nav-item ${page === "settings" ? "active" : ""}`}
            onClick={() => navigate("settings")}
          >
            <Icon name="Settings2" />
            Settings
          </button>
          <button
            className="profile"
            onClick={() => setModal({ kind: "profile" })}
          >
            <span className="avatar">
              {avatarLetter}
            </span>
            <span>
              <strong>{fullName || "Add your name"}</strong>
              <small>Personal workspace</small>
            </span>
            <Icon name="ChevronsUpDown" size={16} />
          </button>
          <div className="innovation">
            A PRODUCT BY <strong>INNOVATION IMPERIAL</strong>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Personal workspace</span>
            <Icon name="ChevronRight" size={14} />
            <strong>{titles[page]}</strong>
          </div>
          <a
            href="#home"
            className="mobile-brand"
            onClick={(e) => {
              e.preventDefault();
              navigate("home");
            }}
          >
            FT<span>$</span> Personal
          </a>
          <div className="topbar-actions">
            {db.preferences.demo && (
              <span className="demo-badge">
                <span />
                Demo workspace
              </span>
            )}
            <button
              className="icon-button"
              aria-label={
                db.preferences.privacy ? "Show amounts" : "Hide amounts"
              }
              onClick={() =>
                update((d) => {
                  d.preferences.privacy = !d.preferences.privacy;
                })
              }
            >
              <Icon name={db.preferences.privacy ? "EyeOff" : "Eye"} />
            </button>
            {assistantAvailable && <button
              className="icon-button"
              aria-label="Open money assistant"
              onClick={() => navigate("assistant")}
            >
              <Icon name="Sparkles" />
            </button>}
            <button
              className="icon-button"
              aria-label="Open settings"
              onClick={() => navigate("settings")}
            >
              <Icon name="Settings2" />
            </button>
            <button
              className="avatar small"
              aria-label="Manage profile"
              onClick={() => setModal({ kind: "profile" })}
            >
              {avatarLetter}
            </button>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {syncNotice && <div className="sync-notice" role="status"><span>{syncNotice}</span>{onExportPending && <button className="text-button" onClick={onExportPending}>Export backup</button>}</div>}
          {storageError && (
            <div className="alert" role="alert">
              {storageError}
            </div>
          )}
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                {page === "home"
                  ? "A LITTLE CLARITY, EVERY DAY"
                  : page === "insights"
                    ? "YOUR MONEY, IN PERSPECTIVE"
                    : "YOUR PERSONAL WORKSPACE"}
              </div>
              <h1>
                {page === "home"
                  ? homeGreeting(db.preferences, new Date().getHours())
                  : titles[page]}
                {page === "home" && <span className="greeting-dot">.</span>}
              </h1>
              <p>
                {
                  (
                    {
                      home: "Here’s where your money stands. Let’s make it count.",
                      transactions: "The everyday details. The bigger picture.",
                      budgets: "Make room for what matters to you.",
                      insights: "Understand the habits behind your numbers.",
                      accounts: "All your balances, in one place.",
                      goals: "Small steps. Something worth saving for.",
                      bills: "A little planning for what’s coming up.",
                      assistant: "Say what happened. Review the entry before it’s recorded.",
                      settings: "Make this space your own.",
                    } as Record<string, string>
                  )[page]
                }
              </p>
              {page === "home" && !fullName && (
                <button className="text-button" onClick={() => setModal({ kind: "profile" })}>
                  Add your name to this workspace
                </button>
              )}
            </div>
            <div className="heading-actions">
              {["home", "transactions", "budgets", "insights"].includes(
                page,
              ) && (
                <label className="month-control">
                  <Icon name="CalendarDays" size={17} />
                  <input
                    aria-label="Select month"
                    type="month"
                    value={month}
                    onChange={(e) =>
                      e.target.value &&
                      update((d) => {
                        d.preferences.month = e.target.value;
                      })
                    }
                  />
                </label>
              )}
              {page !== "settings" && page !== "assistant" && (
                <button
                  className="button primary desktop-add"
                  onClick={() =>
                    setModal({
                      kind:
                        page === "accounts"
                          ? "account"
                          : page === "goals"
                            ? "goal"
                            : page === "bills"
                              ? "bill"
                              : page === "budgets"
                                ? "budget"
                                : "transaction",
                    })
                  }
                >
                  <Icon name="Plus" size={18} />
                  {page === "accounts"
                    ? "Add account"
                    : page === "goals"
                      ? "New goal"
                      : page === "bills"
                        ? "Add bill"
                        : page === "budgets"
                          ? "Add budget"
                          : "Add transaction"}
                </button>
              )}
            </div>
          </div>
          {page === "home" && (
            <>
              <div className="overview-topline">
                <div className="segment range-tabs">
                  {[
                    ["week", "This week"],
                    ["month", "This month"],
                    ["custom", "Custom"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      className={range === key ? "selected" : ""}
                      onClick={() => setRange(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="recorded-label">
                  <span className="status-dot" />
                  Manually tracked{" "}
                  <span className="hide-mobile">· {currency}</span>
                </span>
              </div>
              {range === "custom" && (
                <div className="custom-dates">
                  <label>
                    From
                    <input
                      type="date"
                      value={custom.start}
                      max={custom.end}
                      onChange={(e) =>
                        setCustom({ ...custom, start: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    To
                    <input
                      type="date"
                      min={custom.start}
                      value={custom.end}
                      onChange={(e) =>
                        setCustom({ ...custom, end: e.target.value })
                      }
                    />
                  </label>
                </div>
              )}
              <div className="summary-grid">
                <div className="balance-card">
                  <div className="spread">
                    <span>Total recorded balance</span>
                    <Icon name="Wallet" size={21} />
                  </div>
                  <div className="balance-number">{fmt(balance)}</div>
                  <div className="balance-footer">
                    <span>
                      <span className="tiny-dot" />
                      {
                        db.accounts.filter((a) => a.currency === currency)
                          .length
                      }{" "}
                      manually tracked accounts
                    </span>
                    <button
                      onClick={() => navigate("accounts")}
                      aria-label="View accounts"
                    >
                      <Icon name="ArrowUpRight" size={20} />
                    </button>
                  </div>
                  <span className="balance-art" aria-hidden="true" />
                </div>
                <div className="stat-card">
                  <div className="spread">
                    <BadgeIcon name="ArrowDownLeft" className="income-icon" />
                    <span className="stat-tag">Money in</span>
                  </div>
                  <span className="stat-label">Income received</span>
                  <strong className="stat-number">{fmt(stats.income)}</strong>
                  <div className="stat-foot">
                    <span className="positive">
                      <Icon name="ArrowDownLeft" size={14} />
                      {stats.income > 0
                        ? "A little breathing room"
                        : "Your next chapter"}
                    </span>
                  </div>
                </div>
                <div className="stat-card">
                  <div className="spread">
                    <BadgeIcon name="ArrowUpRight" className="expense-icon" />
                    <span className="stat-tag">Money out</span>
                  </div>
                  <span className="stat-label">Total spent</span>
                  <strong className="stat-number">{fmt(stats.spent)}</strong>
                  <div className="stat-foot">
                    {prevStats.spent > 0 && range === "month" ? (
                      <>
                        <span
                          className={
                            stats.spent > prevStats.spent
                              ? "terracotta"
                              : "positive"
                          }
                        >
                          <Icon
                            name={
                              stats.spent > prevStats.spent
                                ? "TrendingUp"
                                : "TrendingDown"
                            }
                            size={14}
                          />
                          {Math.abs(
                            ((stats.spent - prevStats.spent) /
                              prevStats.spent) *
                              100,
                          ).toFixed(1)}
                          %
                        </span>
                        <span>vs. last month</span>
                      </>
                    ) : (
                      <span>Recorded in this period</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="budget-overview">
                <BadgeIcon name="ChartNoAxesCombined" />
                <div className="budget-overview-title">
                  <strong>Your monthly budget</strong>
                  <small>
                    {fmt(monthStats.spent, false)}{" "}
                    <span>of {fmt(limit, false)} spent</span>
                  </small>
                </div>
                <div className="budget-overview-progress">
                  <Progress value={budgetPercent} />
                  <span>{Math.round(budgetPercent)}%</span>
                </div>
                <div className="budget-remaining">
                  <strong>
                    {fmt(Math.abs(limit - monthStats.spent), false)}
                  </strong>
                  <small>
                    {monthStats.spent > limit
                      ? "over this month"
                      : "left this month"}
                  </small>
                </div>
                <button
                  className="icon-button"
                  aria-label="View budgets"
                  onClick={() => navigate("budgets")}
                >
                  <Icon name="ArrowUpRight" />
                </button>
              </div>
              <div className="dashboard-grid">
                <section className="panel transactions-panel">
                  <div className="panel-heading">
                    <h2>Recent transactions</h2>
                    <button
                      className="text-button"
                      onClick={() => navigate("transactions")}
                    >
                      View all
                      <Icon name="ArrowUpRight" size={16} />
                    </button>
                  </div>
                  <div className="table-labels">
                    <span>TRANSACTION</span>
                    <span>AMOUNT</span>
                  </div>
                  {recent.length ? (
                    recent.slice(0, 5).map(transactionRow)
                  ) : (
                    <Empty
                      title="A fresh page"
                      description="Add a transaction to see your money in motion."
                    />
                  )}
                  <button
                    className="panel-bottom-button"
                    onClick={() => setModal({ kind: "transaction" })}
                  >
                    <Icon name="Plus" size={17} />
                    Record a transaction
                  </button>
                </section>
                <section className="panel spending-panel">
                  <div className="panel-heading">
                    <h2>Spending breakdown</h2>
                    <button
                      className="icon-button"
                      aria-label="Open Money Map"
                      onClick={() => navigate("insights")}
                    >
                      <Icon name="ArrowUpRight" size={19} />
                    </button>
                  </div>
                  <Donut
                    data={categorySpending}
                    total={stats.spent}
                    label={fmt(stats.spent, false)}
                    small
                  />
                  <div className="spending-legend">
                    {categorySpending.slice(0, 3).map((c) => (
                      <div className="spread" key={c.id}>
                        <span>
                          <i style={{ background: c.color }} />
                          {c.name}
                        </span>
                        <strong>
                          {fmt(c.spent, false)}
                          <small>
                            {Math.round((c.spent / (stats.spent || 1)) * 100)}%
                          </small>
                        </strong>
                      </div>
                    ))}
                  </div>
                  <button
                    className="panel-bottom-button"
                    onClick={() => navigate("insights")}
                  >
                    See your Money Map
                    <Icon name="ArrowRight" size={17} />
                  </button>
                </section>
                <section className="panel bills-preview">
                  <div className="panel-heading">
                    <h2>Coming up next</h2>
                    <button
                      className="text-button"
                      onClick={() => navigate("bills")}
                    >
                      All bills
                      <Icon name="ArrowUpRight" size={16} />
                    </button>
                  </div>
                  {upcoming.slice(0, 2).map((b) => (
                    <div className="bill-preview-row" key={b.id}>
                      <span className="calendar-tile">
                        <small>
                          {new Date(b.due + "T12:00:00").toLocaleDateString(
                            "en-ZA",
                            { month: "short" },
                          )}
                        </small>
                        <strong>{Number(b.due.slice(8))}</strong>
                      </span>
                      <span>
                        <strong>{b.name}</strong>
                        <small>{b.frequency} payment</small>
                      </span>
                      <strong>{fmt(b.amount)}</strong>
                      <button
                        className="icon-button"
                        aria-label={`Pay ${b.name}`}
                        onClick={() => setModal({ kind: "payBill", item: b })}
                      >
                        <Icon name="ChevronRight" size={17} />
                      </button>
                    </div>
                  ))}
                  {!upcoming.length && (
                    <Empty
                      title="All clear"
                      description="You have no upcoming bills."
                    />
                  )}
                </section>
                <button
                  className="insight-card"
                  onClick={() => navigate(topInsight.page)}
                >
                  <div className="insight-label">
                    <Icon name="Sparkles" size={16} />A SMALL MONEY INSIGHT
                    <Icon name="ArrowUpRight" size={18} />
                  </div>
                  <h3>{topInsight.title}</h3>
                  <p>{topInsight.text}</p>
                  <span className="insight-decoration" aria-hidden="true">
                    <Icon name="Sprout" size={73} strokeWidth={1} />
                  </span>
                </button>
                <section className="goals-preview">
                  <div className="panel-heading">
                    <h2>A little closer to your goals</h2>
                    <button
                      className="text-button"
                      onClick={() => navigate("goals")}
                    >
                      All goals
                      <Icon name="ArrowUpRight" size={16} />
                    </button>
                  </div>
                  <div className="goal-grid">
                    {db.goals
                      .filter(
                        (g) =>
                          db.accounts.find((a) => a.id === g.accountId)
                            ?.currency === currency,
                      )
                      .slice(0, 2)
                      .map((g) => goalCard(g, true))}
                  </div>
                </section>
              </div>
              <div className="dashboard-footer">
                <span>
                  <Icon name="LockKeyhole" size={13} />
                  Your financial picture stays on this device.
                </span>
                <span>Make every rand intentional.</span>
              </div>
            </>
          )}
          {page === "transactions" && (
            <section className="panel transaction-page">
              <div className="filter-toolbar">
                <label className="search-input">
                  <Icon name="Search" size={18} />
                  <input
                    aria-label="Search transactions"
                    placeholder="Search transactions…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Filter account"
                  value={accountFilter}
                  onChange={(e) => setAccountFilter(e.target.value)}
                >
                  <option value="all">All accounts</option>
                  {db.accounts
                    .filter((a) => a.currency === currency)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
                <button
                  className="button secondary"
                  onClick={() =>
                    download(exportCSV(db), "fts-transactions.csv", "text/csv")
                  }
                >
                  <Icon name="Download" size={17} />
                  <span>Export CSV</span>
                </button>
              </div>
              <div className="transaction-filters">
                <div className="segment">
                  {["all", "expense", "income", "transfer"].map((f) => (
                    <button
                      key={f}
                      className={filter === f ? "selected" : ""}
                      onClick={() => setFilter(f)}
                    >
                      {f === "all"
                        ? "All transactions"
                        : f === "expense"
                          ? "Expenses"
                          : f === "income"
                            ? "Income"
                            : "Transfers"}
                    </button>
                  ))}
                </div>
                <span>{filtered.length} transactions</span>
              </div>
              {filtered.length ? (
                Object.entries(
                  filtered.reduce<Record<string, Transaction[]>>(
                    (groups, t) => {
                      (groups[t.date] ??= []).push(t);
                      return groups;
                    },
                    {},
                  ),
                ).map(([date, tx]) => (
                  <div key={date}>
                    <div className="date-group">
                      <strong>
                        {date === today
                          ? "Today"
                          : new Date(date + "T12:00:00").toLocaleDateString(
                              "en-ZA",
                              {
                                weekday: "short",
                                day: "numeric",
                                month: "long",
                              },
                            )}
                      </strong>
                      <span>{tx!.length} transactions</span>
                      <strong>
                        {fmt(totals(tx!).income - totals(tx!).spent)}
                      </strong>
                    </div>
                    {tx!.map(transactionRow)}
                  </div>
                ))
              ) : (
                <Empty
                  title="No transactions here yet"
                  description="Try another filter or record your first transaction."
                  action={
                    <button
                      className="button primary"
                      onClick={() => setModal({ kind: "transaction" })}
                    >
                      Add transaction
                    </button>
                  }
                />
              )}
            </section>
          )}
          {page === "budgets" && (
            <>
              <div className="budget-page-summary">
                <div>
                  <span>Overall spending</span>
                  <strong>
                    {fmt(monthStats.spent, false)}{" "}
                    <small>of {fmt(limit, false)}</small>
                  </strong>
                  <Progress value={budgetPercent} />
                  <p>{Math.round(budgetPercent)}% of your monthly limit used</p>
                </div>
                <button
                  className="button secondary"
                  onClick={() => setModal({ kind: "limit" })}
                >
                  <Icon name="SlidersHorizontal" size={17} />
                  Edit monthly limit
                </button>
              </div>
              <div className="section-toolbar">
                <h2>Your category budgets</h2>
                <button
                  className="text-button"
                  onClick={() => {
                    const previous = db.budgets.filter(
                      (b) =>
                        b.month === previousMonth && b.currency === currency,
                    );
                    if (!previous.length) {
                      notify("No budgets found for the previous month.");
                      return;
                    }
                    setModal({ kind: "duplicateBudget" });
                  }}
                >
                  <Icon name="Copy" size={17} />
                  Copy last month
                </button>
              </div>
              <div className="budgets-grid">
                {budgets.map((b) => budgetRow(b))}
              </div>
              {!budgets.length && (
                <Empty
                  title="Give your money a plan"
                  description="Add a category budget or copy last month’s allocations."
                />
              )}
              <div className="info-note">
                <Icon name="Info" size={18} />
                <span>
                  Category budgets are flexible. Transfers between your accounts
                  never count as spending. Your overall limit is set separately.
                </span>
              </div>
            </>
          )}
          {page === "accounts" && (
            <>
              <div className="account-summary">
                <div>
                  <span>Total recorded balance · {currency}</span>
                  <h2>{fmt(balance)}</h2>
                </div>
                <div>
                  <span>Assets</span>
                  <strong>
                    {fmt(
                      db.accounts
                        .filter(
                          (a) =>
                            a.currency === currency &&
                            accountBalance(db, a.id) > 0,
                        )
                        .reduce((s, a) => s + accountBalance(db, a.id), 0),
                    )}
                  </strong>
                </div>
                <div>
                  <span>Liabilities</span>
                  <strong>
                    {fmt(
                      db.accounts
                        .filter(
                          (a) =>
                            a.currency === currency &&
                            accountBalance(db, a.id) < 0,
                        )
                        .reduce((s, a) => s + accountBalance(db, a.id), 0),
                    )}
                  </strong>
                </div>
              </div>
              <div className="accounts-grid">
                {db.accounts.map((a) => (
                  <div className="account-card panel" key={a.id}>
                    <div className="spread">
                      <BadgeIcon name={accountIcons[a.type]} />
                      <button
                        className="icon-button"
                        aria-label={`Edit ${a.name}`}
                        onClick={() => setModal({ kind: "account", item: a })}
                      >
                        <Icon name="Ellipsis" />
                      </button>
                    </div>
                    <span className="account-type">
                      {a.type}
                      {a.type === "Credit card" && <em>Liability</em>}
                    </span>
                    <h2>{a.name}</h2>
                    <strong className="account-amount">
                      {db.preferences.privacy
                        ? "••••••"
                        : money(
                            accountBalance(db, a.id),
                            a.currency,
                            true,
                            db.preferences.numberFormat,
                          )}
                    </strong>
                    <div className="account-card-footer">
                      <span>{a.currency} · Manually tracked</span>
                      <button
                        className="text-button"
                        onClick={() => {
                          navigate("transactions");
                          setAccountFilter(a.id);
                          if (a.currency !== currency)
                            update((d) => {
                              d.preferences.currency = a.currency;
                            });
                        }}
                      >
                        View activity
                        <Icon name="ArrowUpRight" size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="info-note">
                <Icon name="Info" size={18} />
                <span>
                  Balances include opening balances and every recorded
                  transaction. Different currencies are kept separate. No bank
                  connection is required.
                </span>
              </div>
            </>
          )}
          {page === "goals" && (
            <>
              <div className="savings-banner">
                <BadgeIcon name="Sprout" />
                <div>
                  <span>Set aside for your future</span>
                  <strong>
                    {fmt(
                      db.contributions
                        .filter(
                          (c) =>
                            db.accounts.find(
                              (a) =>
                                a.id ===
                                db.goals.find((g) => g.id === c.goalId)
                                  ?.accountId,
                            )?.currency === currency,
                        )
                        .reduce((s, c) => s + c.amount, 0),
                    )}{" "}
                    <small>across your {currency} goals</small>
                  </strong>
                </div>
                <button
                  className="button primary"
                  onClick={() => setModal({ kind: "contribution" })}
                >
                  <Icon name="Plus" size={18} />
                  Add contribution
                </button>
              </div>
              <div className="goal-grid full-goals">
                {db.goals.map((g) => goalCard(g))}
              </div>
              {!db.goals.length && (
                <Empty
                  title="Something to look forward to"
                  description="Create your first savings goal and start small."
                />
              )}
              <div className="info-note">
                <Icon name="Info" size={18} />
                <span>
                  Contributions are linked to recorded transfers into a savings
                  account. Your money stays part of your total balance.
                </span>
              </div>
            </>
          )}
          {page === "bills" && (
            <>
              <div className="bills-summary panel">
                <BadgeIcon name="CalendarDays" />
                <div>
                  <span>Upcoming commitments · {currency}</span>
                  <strong>
                    {fmt(upcoming.reduce((s, b) => s + b.amount, 0))}
                  </strong>
                </div>
                <span>{upcoming.length} recurring payments</span>
              </div>
              <div className="section-toolbar">
                <div className="segment">
                  <button
                    className={billTab === "upcoming" ? "selected" : ""}
                    onClick={() => setBillTab("upcoming")}
                  >
                    Upcoming
                  </button>
                  <button
                    className={billTab === "paid" ? "selected" : ""}
                    onClick={() => setBillTab("paid")}
                  >
                    Payment history
                  </button>
                </div>
              </div>
              <section className="panel">
                {billTab === "upcoming"
                  ? upcoming.map((b) => (
                      <div className="bill-full-row" key={b.id}>
                        <BadgeIcon
                          name={
                            db.categories.find((c) => c.id === b.categoryId)
                              ?.icon || "CalendarDays"
                          }
                        />
                        <div className="row-description">
                          <strong>{b.name}</strong>
                          <small>
                            Due{" "}
                            {new Date(b.due + "T12:00:00").toLocaleDateString(
                              "en-ZA",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              },
                            )}{" "}
                            · {b.frequency}
                          </small>
                        </div>
                        <strong>{fmt(b.amount)}</strong>
                        <button
                          className="button secondary"
                          onClick={() => setModal({ kind: "payBill", item: b })}
                        >
                          Mark paid
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Edit ${b.name}`}
                          onClick={() => setModal({ kind: "bill", item: b })}
                        >
                          <Icon name="Pencil" size={17} />
                        </button>
                      </div>
                    ))
                  : recurring.flatMap((b) =>
                      b.paidOccurrences.map((d) => (
                        <div className="bill-full-row" key={b.id + d}>
                          <BadgeIcon name="Check" />
                          <div className="row-description">
                            <strong>{b.name}</strong>
                            <small>Paid occurrence: {d}</small>
                          </div>
                          <span className="paid-pill">
                            <Icon name="Check" size={14} />
                            Paid
                          </span>
                        </div>
                      )),
                    )}
                {billTab === "upcoming" && !upcoming.length && (
                  <Empty
                    title="Nothing coming up"
                    description="Add your recurring commitments to keep track of the next due date."
                  />
                )}
                {billTab === "paid" &&
                  !recurring.some((b) => b.paidOccurrences.length) && (
                    <Empty
                      title="A clear payment history"
                      description="Your paid bills will appear here."
                    />
                  )}
              </section>
            </>
          )}
          {page === "insights" && (
            <>
              <div className="insights-grid">
                <section className="panel money-map">
                  <div className="panel-heading">
                    <h2>Where your money went</h2>
                    <span>{monthLabel(month)}</span>
                  </div>
                  <Donut
                    data={categorySpending}
                    total={stats.spent}
                    label={fmt(stats.spent, false)}
                  />
                  <div className="map-legend">
                    {categorySpending.map((c) => (
                      <div className="spread" key={c.id}>
                        <span>
                          <i style={{ background: c.color }} />
                          {c.name}
                        </span>
                        <strong>
                          {fmt(c.spent, false)}
                          <small>
                            {Math.round((c.spent / (stats.spent || 1)) * 100)}%
                          </small>
                        </strong>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="panel income-chart">
                  <div className="panel-heading">
                    <h2>Income vs. spending</h2>
                  </div>
                  <div className="chart-key">
                    <span>
                      <i />
                      Income
                    </span>
                    <span>
                      <i />
                      Spending
                    </span>
                  </div>
                  <BarChart db={db} month={month} fmt={fmt} />
                  <div className="chart-summary">
                    <span>This month’s difference</span>
                    <strong
                      className={
                        monthStats.income - monthStats.spent >= 0
                          ? "positive"
                          : "terracotta"
                      }
                    >
                      {fmt(monthStats.income - monthStats.spent, false)}
                    </strong>
                  </div>
                </section>
                <section className="panel trend-panel">
                  <div className="panel-heading">
                    <h2>Your spending trend</h2>
                    <span>Daily cumulative spending</span>
                  </div>
                  <Trend
                    transactions={monthTx}
                    fmt={fmt}
                    month={month}
                    cycleDay={db.preferences.cycleDay}
                  />
                </section>
                <div className="insight-list">
                  {aiInsight?.(db.preferences.privacy)}
                  <article className="insight-detail">
                    <BadgeIcon name="ChartPie" />
                    <h3>Your largest category</h3>
                    <p>
                      {categorySpending.length
                        ? `${categorySpending[0].name} makes up ${Math.round((categorySpending[0].spent / (stats.spent || 1)) * 100)}% of your recorded spending this period.`
                        : "Record an expense to understand your spending mix."}
                    </p>
                  </article>
                  <article className="insight-detail">
                    <BadgeIcon name="CalendarDays" />
                    <h3>What’s on the horizon</h3>
                    <p>
                      {
                        upcoming.filter(
                          (b) =>
                            b.due >= today && b.due <= nextDue(today, "Weekly"),
                        ).length
                      }{" "}
                      bills are due within seven days of {today}. Your upcoming
                      commitments total{" "}
                      {fmt(
                        upcoming.reduce((s, b) => s + b.amount, 0),
                        false,
                      )}
                      .
                    </p>
                  </article>
                </div>
              </div>
            </>
          )}
          {page === "assistant" && assistantAvailable && <Suspense fallback={<div className="panel assistant-panel" role="status">Opening your assistant…</div>}><AssistantChat db={db} update={update} /></Suspense>}
          {page === "settings" && (
            <>
              <div className="settings-grid">
                <section className="panel settings-section">
                  <h2>Your profile & preferences</h2>
                  <button
                    className="settings-row"
                    onClick={() => setModal({ kind: "profile" })}
                  >
                    <BadgeIcon name="UserRound" />
                    <span>
                      <strong>Personal details</strong>
                      <small>{fullName || "Add your first name and surname"}</small>
                    </span>
                    <Icon name="ChevronRight" size={17} />
                  </button>
                  {signedIn && signOut && (
                    <button className="settings-row" onClick={signOut}>
                      <BadgeIcon name="LogOut" />
                      <span>
                        <strong>Sign out & switch account</strong>
                        <small>Use another email or username. Your workspace stays saved.</small>
                      </span>
                      <Icon name="ChevronRight" size={17} />
                    </button>
                  )}
                  <button
                    className="settings-row"
                    onClick={() => navigate("accounts")}
                  >
                    <BadgeIcon name="Wallet" />
                    <span>
                      <strong>Accounts & cash wallets</strong>
                      <small>
                        {db.accounts.length}{" "}
                        {db.accounts.length === 1 ? "account" : "accounts"} ·
                        Add or edit where your money is held
                      </small>
                    </span>
                    <Icon name="ChevronRight" size={17} />
                  </button>
                  <button
                    className="settings-row"
                    onClick={() => setModal({ kind: "moneyPreferences" })}
                  >
                    <BadgeIcon name="Wallet" />
                    <span>
                      <strong>Currency & income</strong>
                      <small>{currency} · income {fmt(db.preferences.incomeEstimate, false)}</small>
                    </span>
                    <Icon name="ChevronRight" size={17} />
                  </button>
                  <button
                    className="settings-row"
                    onClick={() => setModal({ kind: "cycle" })}
                  >
                    <BadgeIcon name="CalendarDays" />
                    <span>
                      <strong>Budget cycle</strong>
                      <small>
                        Starts on day {db.preferences.cycleDay} of each month
                      </small>
                    </span>
                    <Icon name="ChevronRight" size={17} />
                  </button>
                  <div className="settings-row">
                    <BadgeIcon name="SunMoon" />
                    <label htmlFor="theme">
                      <strong>Appearance</strong>
                      <small>A little light, or a little dark.</small>
                    </label>
                    <select
                      id="theme"
                      value={db.preferences.theme}
                      onChange={(e) =>
                        update((d) => {
                          d.preferences.theme = e.target.value as
                            "light" | "dark" | "system";
                        })
                      }
                    >
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                      <option value="system">System</option>
                    </select>
                  </div>
                  <div className="settings-row">
                    <BadgeIcon name="Eye" />
                    <span>
                      <strong>Hide monetary amounts</strong>
                      <small>Keep your numbers private on screen.</small>
                    </span>
                    <button
                      className={`switch ${db.preferences.privacy ? "on" : ""}`}
                      role="switch"
                      aria-checked={db.preferences.privacy}
                      aria-label="Hide monetary amounts"
                      onClick={() =>
                        update((d) => {
                          d.preferences.privacy = !d.preferences.privacy;
                        })
                      }
                    >
                      <span />
                    </button>
                  </div>
                </section>
                {accountSettings}
                <section className="panel settings-section">
                  <h2>Your data</h2>
                  <button
                    className="settings-row"
                    onClick={() =>
                      download(
                        exportCSV(db),
                        "fts-transactions.csv",
                        "text/csv",
                      )
                    }
                  >
                    <BadgeIcon name="Download" />
                    <span>
                      <strong>Export transactions</strong>
                      <small>Download your complete ledger as CSV.</small>
                    </span>
                    <Icon name="ArrowUpRight" size={17} />
                  </button>
                  <button
                    className="settings-row"
                    onClick={() => fileRef.current?.click()}
                  >
                    <BadgeIcon name="Upload" />
                    <span>
                      <strong>Import transactions</strong>
                      <small>Use the exported CSV column format.</small>
                    </span>
                    <Icon name="ChevronRight" size={17} />
                  </button>
                  <button
                    className="settings-row"
                    onClick={() =>
                      download(
                        JSON.stringify(db, null, 2),
                        "fts-personal-backup.json",
                        "application/json",
                      )
                    }
                  >
                    <BadgeIcon name="DatabaseBackup" />
                    <span>
                      <strong>Download a backup</strong>
                      <small>
                        All accounts, budgets, goals and preferences.
                      </small>
                    </span>
                    <Icon name="ArrowUpRight" size={17} />
                  </button>
                  <button
                    className="settings-row"
                    onClick={() => backupRef.current?.click()}
                  >
                    <BadgeIcon name="FolderOpen" />
                    <span>
                      <strong>Restore a backup</strong>
                      <small>Replace this workspace with a saved backup.</small>
                    </span>
                    <Icon name="ChevronRight" size={17} />
                  </button>
                </section>
                <section className="panel settings-section">
                  <div className="spread">
                    <h2>Your categories</h2>
                    <button
                      className="text-button"
                      onClick={() => setModal({ kind: "category" })}
                    >
                      <Icon name="Plus" size={17} />
                      Add category
                    </button>
                  </div>
                  <label className="search-input">
                    <Icon name="Search" size={17} />
                    <input
                      aria-label="Search categories"
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                      placeholder="Find a category…"
                    />
                  </label>
                  <div className="category-settings">
                    {db.categories
                      .filter((c) =>
                        c.name
                          .toLowerCase()
                          .includes(categorySearch.toLowerCase()),
                      )
                      .map((c) => (
                        <button
                          key={c.id}
                          onClick={() =>
                            setModal({ kind: "category", item: c })
                          }
                        >
                          <Icon name={c.icon} size={17} />
                          {c.name}
                          <Icon name="Pencil" size={13} />
                        </button>
                      ))}
                  </div>
                </section>
                <section className="panel settings-section">
                  <h2>Your workspace</h2>
                  <p className="settings-copy">
                    {db.preferences.demo
                      ? "You’re using fictional demonstration data. Start fresh whenever you’re ready."
                      : offlineSession ? "You're using this device's offline copy. Changes will sync when you reconnect." : signedIn ? "Your records are saved to your Convex workspace." : "This is your personal workspace. Your records are stored locally in this browser."}
                  </p>
                  <button
                    className="button secondary full"
                    onClick={() => setModal({ kind: "onboarding" })}
                  >
                    <Icon name="Sprout" size={18} />
                    Set up my workspace
                  </button>
                  <button
                    className="settings-row"
                    onClick={() => setModal({ kind: "reset" })}
                  >
                    <BadgeIcon name="RotateCcw" />
                    <span>
                      <strong>Reset demonstration data</strong>
                      <small>Replace all records with the original demo.</small>
                    </span>
                    <Icon name="ChevronRight" size={17} />
                  </button>
                  <button
                    className="text-button danger"
                    onClick={() => setModal({ kind: "clear" })}
                  >
                    <Icon name="Trash2" size={16} />
                    Clear all financial data
                  </button>
                </section>
              </div>
            </>
          )}
          {db.preferences.demo &&
            !db.preferences.onboarded &&
            page === "home" && (
              <div className="demo-setup">
                <span>
                  <strong>A space to try things out.</strong> You’re viewing
                  fictional demo data.
                </span>
                <button
                  className="text-button"
                  onClick={() => setModal({ kind: "onboarding" })}
                >
                  Make it yours
                  <Icon name="ArrowRight" size={16} />
                </button>
                <button
                  className="icon-button"
                  aria-label="Dismiss demo introduction"
                  onClick={() =>
                    update((d) => {
                      d.preferences.onboarded = true;
                    })
                  }
                >
                  <Icon name="X" size={16} />
                </button>
              </div>
            )}
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {[
          ["home", "House", "Home"],
          ["transactions", "ChartNoAxesColumnIncreasing", "Transactions"],
          ["add", "Plus", "Add"],
          ["budgets", "Wallet", "Budgets"],
          ["insights", "TrendingUp", "Insights"],
        ].map(([key, icon, label]) => (
          <button
            key={key}
            className={`${page === key ? "active" : ""} ${key === "add" ? "add-nav" : ""}`}
            onClick={() =>
              key === "add" ? setModal({ kind: "transaction" }) : navigate(key)
            }
            aria-current={page === key ? "page" : undefined}
          >
            <span>
              <Icon name={icon} size={key === "add" ? 27 : 21} />
            </span>
            <small>{label}</small>
          </button>
        ))}
      </nav>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f)
            try {
              const result = importCSV(db, await f.text());
              update((d) => {
                d.transactions.push(...result.transactions);
              });
              notify(
                `Imported ${result.transactions.length} transactions. ${result.skipped} existing records skipped.`,
              );
            } catch (error) {
              notify((error as Error).message);
            }
          e.target.value = "";
        }}
      />
      <input
        ref={backupRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f)
            try {
              const parsed = JSON.parse(await f.text());
              if (!isDatabase(parsed))
                throw new Error(
                  "This file is not a valid FT$ Personal backup.",
                );
              setModal({ kind: "restore", item: parsed });
            } catch (error) {
              notify((error as Error).message);
            }
          e.target.value = "";
        }}
      />
      {modal && (
        <FormSheet
          modal={modal}
          db={db}
          update={update}
          close={() => setModal(null)}
          notify={notify}
          paidBill={paidBill}
          replace={setDb}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <Icon name="CheckCircle2" size={19} />
          <span>{toast}</span>
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <Icon name="X" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

function Donut({
  data,
  total,
  label,
  small = false,
}: {
  data: { spent: number; color: string; name: string }[];
  total: number;
  label: string;
  small?: boolean;
}) {
  let offset = 0;
  return (
    <div className={`donut-wrap ${small ? "small" : ""}`}>
      <svg
        className="donut"
        viewBox="0 0 200 200"
        role="img"
        aria-label={
          total
            ? `Spending by category: ${data.map((c) => `${c.name} ${Math.round((c.spent / total) * 100)}%`).join(", ")}`
            : "No spending recorded"
        }
      >
        <circle
          cx="100"
          cy="100"
          r="77"
          fill="none"
          stroke="var(--track)"
          strokeWidth="28"
        />
        {data.map((c) => {
          const length = (c.spent / (total || 1)) * 483.8;
          const dashOffset = -offset;
          offset += length;
          return (
            <circle
              key={c.name}
              cx="100"
              cy="100"
              r="77"
              fill="none"
              stroke={c.color}
              strokeWidth="28"
              strokeDasharray={`${length} ${483.8 - length}`}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 100 100)"
            />
          );
        })}
      </svg>
      <div className="donut-label">
        <small>Total spent</small>
        <strong>{label}</strong>
        <span>{data.length} categories</span>
      </div>
    </div>
  );
}
function BarChart({
  db,
  month,
  fmt,
}: {
  db: Database;
  month: string;
  fmt: (n: number, d?: boolean) => string;
}) {
  const months = [2, 1, 0].map((offset) => {
    const d = new Date(month + "-02T12:00:00Z");
    d.setUTCMonth(d.getUTCMonth() - offset);
    return d.toISOString().slice(0, 7);
  });
  const values = months.map((m) => totals(periodTransactions(db, m)));
  const max = Math.max(1, ...values.flatMap((v) => [v.income, v.spent]));
  return (
    <div className="bar-chart">
      {values.map((v, i) => (
        <div className="bar-group" key={months[i]}>
          <div className="bar-pair">
            {["income", "spent"].map((k) => (
              <div
                className={`bar ${k}`}
                style={{
                  height: `${Math.max(1, (v[k as "income" | "spent"] / max) * 100)}%`,
                }}
                key={k}
              >
                <span>{fmt(v[k as "income" | "spent"], false)}</span>
              </div>
            ))}
          </div>
          <small>
            {new Date(months[i] + "-02").toLocaleDateString("en-ZA", {
              month: "short",
              year: "2-digit",
            })}
          </small>
        </div>
      ))}
    </div>
  );
}
function Trend({
  transactions,
  fmt,
  month,
  cycleDay,
}: {
  transactions: Transaction[];
  fmt: (n: number, d?: boolean) => string;
  month: string;
  cycleDay: number;
}) {
  const daily = cumulativeSpending(transactions, month, cycleDay).map(
    (day) => day.amount,
  );
  const max = Math.max(1, ...daily);
  const points = daily
    .map((n, i) => `${(i / (daily.length - 1)) * 600},${150 - (n / max) * 130}`)
    .join(" ");
  return (
    <div className="trend-chart">
      <div className="trend-scale">
        <span>{fmt(max, false)}</span>
        <span>{fmt(0, false)}</span>
      </div>
      <svg
        viewBox="0 0 600 180"
        role="img"
        aria-label={`Cumulative spending over the selected budget period, ending at ${fmt(daily.at(-1) || 0, false)}`}
      >
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c8e86b" stopOpacity=".4" />
            <stop offset="100%" stopColor="#c8e86b" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d={`M0,150 L${points.replaceAll(" ", " L")} L600,180 L0,180 Z`}
          fill="url(#trendFill)"
        />
        <polyline
          points={points}
          stroke="#678a3e"
          strokeWidth="3"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="trend-days">
        <span>Day 1</span>
        <span>Day 15</span>
        <span>Day {daily.length}</span>
      </div>
    </div>
  );
}
