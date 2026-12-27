import { useEffect, useRef, useState, type ReactNode } from "react";
import type {
  Account,
  Bill,
  Budget,
  Category,
  Database,
  Goal,
  Transaction,
} from "./data";
import { categories, createDemo, uid } from "./data";
import { minor, money } from "./finance";
import { profileDetails } from "./domain/profile";
import { accountIcons, BadgeIcon, Icon } from "./ui";

export type Modal = { kind: string; item?: unknown };
type Props = {
  modal: Modal;
  db: Database;
  update: (fn: (d: Database) => void) => void;
  close: () => void;
  notify: (s: string) => void;
  paidBill: (b: Bill, create: boolean) => void;
  replace: (d: Database) => void;
};
const dateNow = () => new Date().toLocaleDateString("en-CA");
const currencies = ["ZAR", "LSL", "USD", "GBP", "EUR"];
const moneyValue = (n: number) => String(n / 100);
export function FormSheet({
  modal,
  db,
  update,
  close,
  notify,
  paidBill,
  replace,
}: Props) {
  const { kind } = modal;
  const item = modal.item as Record<string, unknown> | undefined;
  const transaction = modal.item as Transaction | undefined;
  const [type, setType] = useState<Transaction["type"]>(
    kind === "transaction" && transaction ? transaction.type : "expense",
  );
  const [amount, setAmount] = useState(
    kind === "transaction" && transaction ? moneyValue(transaction.amount) : "",
  );
  const [category, setCategory] = useState(
    kind === "transaction" && transaction
      ? transaction.categoryId
      : "groceries",
  );
  const [catSearch, setCatSearch] = useState("");
  const [showCategories, setShowCategories] = useState(false);
  const [account, setAccount] = useState(
    kind === "transaction" && transaction
      ? transaction.accountId
      : db.accounts.find((a) => a.currency === db.preferences.currency)?.id ||
          "",
  );
  const [goalId, setGoalId] = useState(
    kind === "contribution"
      ? (item?.id as string) || db.goals[0]?.id || ""
      : "",
  );
  const [error, setError] = useState("");
  const [createExpense, setCreateExpense] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    trigger.current = document.activeElement as HTMLElement;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => {
      ref.current
        ?.querySelector<HTMLElement>('input:not([type="hidden"]),button,select')
        ?.focus();
    });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const focusable = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input:not([type="hidden"]),select,textarea,a[href]',
          ) || [],
        ).filter((el) => el.offsetParent !== null);
        const first = focusable[0],
          last = focusable.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", key);
      trigger.current?.focus();
    };
  }, []);
  const titles: Record<string, string> = {
    transaction: transaction ? "Edit transaction" : "Add transaction",
    account: item ? "Edit account" : "Add account",
    goal: item ? "Edit savings goal" : "Create a savings goal",
    contribution: "A little closer to your goal",
    budget: item ? "Edit category budget" : "Add category budget",
    bill: item ? "Edit recurring bill" : "Add recurring bill",
    payBill: "Record a bill payment",
    profile: "Personal details",
    moneyPreferences: "Currency & income",
    cycle: "Your budget cycle",
    limit: "Your monthly limit",
    category: item ? "Edit category" : "Add a category",
    onboarding: "Make this space yours",
    reset: "Reset demonstration data?",
    clear: "Clear your financial data?",
    restore: "Restore this backup?",
    duplicateBudget: "Copy last month’s budgets?",
  };
  const success = (message: string) => {
    close();
    notify(message);
  };
  const field = (label: string, children: ReactNode, extra = "") => (
    <label className={`form-field ${extra}`}>
      <span>{label}</span>
      {children}
    </label>
  );
  const text = (
    name: string,
    label: string,
    value: unknown = "",
    required = true,
  ) =>
    field(
      label,
      <input
        name={name}
        defaultValue={String(value ?? "")}
        required={required}
        maxLength={100}
      />,
    );
  const decimal = (
    name: string,
    label: string,
    value: unknown = "",
    allowNegative = false,
  ) =>
    field(
      label,
      <input
        name={name}
        inputMode="decimal"
        defaultValue={String(value ?? "")}
        required
        pattern={
          allowNegative ? "-?[0-9]+(\.[0-9]{1,2})?" : "[0-9]+(\.[0-9]{1,2})?"
        }
        placeholder="0.00"
      />,
    );
  const accountSelect = (
    name: string,
    label: string,
    defaultValue: string,
    filter?: (a: Account) => boolean,
  ) =>
    field(
      label,
      <select name={name} defaultValue={defaultValue} required>
        {db.accounts.filter(filter || (() => true)).map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} · {a.currency}
          </option>
        ))}
      </select>,
    );
  const categorySelect = (defaultValue: string) =>
    field(
      "Category",
      <select name="categoryId" defaultValue={defaultValue}>
        {db.categories
          .filter((c) => !["salary", "freelance", "transfer"].includes(c.id))
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
      </select>,
    );
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) || "").trim();
    const positive = (key: string, label = "Amount") => {
      const n = minor(get(key));
      if (!Number.isFinite(n) || n <= 0)
        throw new Error(
          `${label} must be greater than zero, with up to two decimal places.`,
        );
      return n;
    };
    try {
      if (kind === "transaction") {
        const n = minor(amount);
        if (!Number.isFinite(n) || n <= 0)
          throw new Error(
            "Enter an amount greater than zero, with up to two decimal places.",
          );
        const from = db.accounts.find((a) => a.id === account);
        if (!from)
          throw new Error("Add an account before recording a transaction.");
        const destination = get("toAccountId");
        if (
          type === "transfer" &&
          (!destination ||
            destination === account ||
            db.accounts.find((a) => a.id === destination)?.currency !==
              from.currency)
        )
          throw new Error(
            "Choose a different destination account in the same currency.",
          );
        if (
          transaction &&
          db.contributions.some((c) => c.transactionId === transaction.id)
        ) {
          const contribution = db.contributions.find(
            (c) => c.transactionId === transaction.id,
          )!;
          const g = db.goals.find((g) => g.id === contribution.goalId);
          if (type !== "transfer" || destination !== g?.accountId)
            throw new Error(
              "This transfer is linked to a savings goal. Keep its destination account and transfer type, or delete it and create a new entry.",
            );
        }
        const tx: Transaction = {
          id: transaction?.id || uid(),
          type,
          amount: n,
          accountId: account,
          toAccountId: type === "transfer" ? destination : undefined,
          categoryId: type === "transfer" ? "transfer" : category,
          description:
            get("description") ||
            (type === "transfer"
              ? "Account transfer"
              : db.categories.find((c) => c.id === category)?.name) ||
            "Transaction",
          date: get("date"),
          notes: get("notes"),
          recurringKey: transaction?.recurringKey,
        };
        update((d) => {
          if (transaction)
            d.transactions = d.transactions.map((t) =>
              t.id === transaction.id ? tx : t,
            );
          else d.transactions.push(tx);
          d.contributions
            .filter((c) => c.transactionId === tx.id)
            .forEach((c) => {
              c.amount = n;
              c.date = tx.date;
            });
        });
        success(transaction ? "Transaction updated." : "Transaction recorded.");
      } else if (kind === "account") {
        const raw = get("openingBalance");
        const negative = raw.startsWith("-");
        const opening = minor(negative ? raw.slice(1) : raw);
        if (!Number.isFinite(opening))
          throw new Error(
            "Enter a valid opening balance, with up to two decimal places.",
          );
        const accountItem = modal.item as Account | undefined;
        const curr = get("currency") as Account["currency"];
        if (
          accountItem &&
          accountItem.currency !== curr &&
          (db.transactions.some(
            (t) =>
              t.accountId === accountItem.id ||
              t.toAccountId === accountItem.id,
          ) ||
            db.goals.some((g) => g.accountId === accountItem.id) ||
            db.bills.some((b) => b.accountId === accountItem.id))
        )
          throw new Error(
            "This account has linked records. Create a new account for a different currency.",
          );
        const value: Account = {
          id: accountItem?.id || uid(),
          name: get("name"),
          type: get("type") as Account["type"],
          currency: curr,
          openingBalance: negative ? -opening : opening,
        };
        update((d) => {
          if (accountItem)
            d.accounts = d.accounts.map((a) => (a.id === value.id ? value : a));
          else d.accounts.push(value);
        });
        success("Account saved.");
      } else if (kind === "goal") {
        const target = positive("target", "Target amount");
        const value: Goal = {
          id: (item?.id as string) || uid(),
          name: get("name"),
          target,
          date: get("date"),
          accountId: get("accountId"),
          icon: get("icon"),
        };
        if (
          item &&
          db.contributions.some((c) => c.goalId === item.id) &&
          get("accountId") !== item.accountId
        )
          throw new Error(
            "This goal has contributions. Keep its linked account, or create a new goal.",
          );
        update((d) => {
          if (item)
            d.goals = d.goals.map((g) => (g.id === item.id ? value : g));
          else d.goals.push(value);
        });
        success("Savings goal saved.");
      } else if (kind === "contribution") {
        const n = positive("amount");
        const goal = db.goals.find((g) => g.id === goalId);
        if (!goal) throw new Error("Create a savings goal first.");
        const from = db.accounts.find((a) => a.id === get("fromAccountId"));
        const to = db.accounts.find((a) => a.id === goal.accountId);
        if (!from || !to || from.id === to.id || from.currency !== to.currency)
          throw new Error(
            "Choose a different source account in the same currency as your goal.",
          );
        const transactionId = uid();
        update((d) => {
          d.transactions.push({
            id: transactionId,
            type: "transfer",
            amount: n,
            accountId: from.id,
            toAccountId: to.id,
            categoryId: "transfer",
            description: `${goal.name} contribution`,
            date: get("date"),
          });
          d.contributions.push({
            id: uid(),
            goalId: goal.id,
            amount: n,
            date: get("date"),
            transactionId,
          });
        });
        success("Contribution recorded as an account transfer.");
      } else if (kind === "budget") {
        const n = positive("amount", "Budget amount");
        const categoryId = get("categoryId");
        const existing = db.budgets.find(
          (b) =>
            b.month === db.preferences.month &&
            b.currency === db.preferences.currency &&
            b.categoryId === categoryId &&
            b.id !== item?.id,
        );
        if (existing)
          throw new Error(
            "This category already has a budget for this month. Edit the existing budget.",
          );
        const value: Budget = {
          id: (item?.id as string) || uid(),
          month: db.preferences.month,
          categoryId,
          amount: n,
          currency: db.preferences.currency,
        };
        update((d) => {
          if (item)
            d.budgets = d.budgets.map((b) => (b.id === item.id ? value : b));
          else d.budgets.push(value);
        });
        success("Category budget saved.");
      } else if (kind === "bill") {
        const n = positive("amount");
        const value: Bill = {
          id: (item?.id as string) || uid(),
          name: get("name"),
          amount: n,
          categoryId: get("categoryId"),
          accountId: get("accountId"),
          due: get("due"),
          frequency: get("frequency") as Bill["frequency"],
          paidOccurrences: (item?.paidOccurrences as string[]) || [],
        };
        if (value.paidOccurrences.includes(value.due))
          throw new Error(
            "This due date is already marked paid. Choose the next unpaid date.",
          );
        update((d) => {
          if (item)
            d.bills = d.bills.map((b) => (b.id === item.id ? value : b));
          else d.bills.push(value);
        });
        success("Recurring payment saved.");
      } else if (kind === "profile") {
        const firstName = get("firstName");
        const lastName = get("lastName");
        const preferredName = get("preferredName");
        if (!firstName || [firstName, lastName, preferredName].some(value => value.length > 80))
          throw new Error("Enter a first name of up to 80 characters.");
        update((d) => {
          d.preferences.firstName = firstName;
          d.preferences.lastName = lastName;
          d.preferences.preferredName = preferredName;
          d.preferences.name = [firstName, lastName].filter(Boolean).join(" ");
        });
        success("Personal details updated.");
      } else if (kind === "moneyPreferences") {
        const income = minor(get("income"));
        if (!Number.isFinite(income))
          throw new Error("Enter a valid monthly income estimate.");
        update((d) => {
          d.preferences.currency = get(
            "currency",
          ) as Database["preferences"]["currency"];
          d.preferences.incomeEstimate = income;
          d.preferences.numberFormat = get("numberFormat") as "en-GB" | "en-ZA";
        });
        success("Money preferences updated. Amounts stay in their original currencies.");
      } else if (kind === "cycle") {
        update((d) => {
          d.preferences.cycleDay = Number(get("cycleDay"));
        });
        success("Budget cycle updated.");
      } else if (kind === "limit") {
        const n = positive("amount", "Monthly limit");
        update((d) => {
          d.preferences.monthlyLimit = n;
          d.preferences.limits = {
            ...d.preferences.limits,
            [d.preferences.currency]: n,
          };
        });
        success("Monthly spending limit updated.");
      } else if (kind === "category") {
        if (
          db.categories.some(
            (c) =>
              c.name.toLowerCase() === get("name").toLowerCase() &&
              c.id !== item?.id,
          )
        )
          throw new Error("A category with this name already exists.");
        const value: Category = {
          id: (item?.id as string) || uid(),
          name: get("name"),
          icon: get("icon"),
          color: get("color") || "#819764",
        };
        update((d) => {
          if (item)
            d.categories = d.categories.map((c) =>
              c.id === item.id ? value : c,
            );
          else d.categories.push(value);
        });
        success("Category saved.");
      } else if (kind === "onboarding") {
        const firstName = get("firstName");
        const lastName = get("lastName");
        if (!firstName || firstName.length > 80 || lastName.length > 80)
          throw new Error("Enter a first name of up to 80 characters.");
        const opening = minor(get("openingBalance"));
        const income = minor(get("income"));
        const budget = positive("budget", "Monthly limit");
        if (!Number.isFinite(opening) || !Number.isFinite(income))
          throw new Error("Enter valid opening balance and income amounts.");
        const fresh = createDemo();
        fresh.accounts = [
          {
            id: "my-main",
            name: get("accountName"),
            type: "Bank account",
            openingBalance: opening,
            currency: get("currency") as Account["currency"],
          },
        ];
        fresh.transactions = [];
        fresh.goals = [];
        fresh.contributions = [];
        fresh.bills = [];
        fresh.preferences = {
          ...fresh.preferences,
          name: [firstName, lastName].filter(Boolean).join(" "),
          firstName,
          lastName,
          preferredName: "",
          currency: get("currency") as Account["currency"],
          incomeEstimate: income,
          cycleDay: Number(get("cycleDay")),
          monthlyLimit: budget,
          limits: { [get("currency")]: budget },
          demo: false,
          onboarded: true,
          month: new Date().toISOString().slice(0, 7),
        };
        fresh.budgets =
          get("initialBudgets") === "on"
            ? fresh.budgets
                .filter((b) => b.month === "2026-12")
                .map((b) => ({
                  ...b,
                  id: uid(),
                  month: fresh.preferences.month,
                  currency: fresh.preferences.currency,
                }))
            : [];
        replace(fresh);
        success("Your workspace is ready. Start with your first transaction.");
      } else if (kind === "reset") {
        replace(createDemo());
        success("Demonstration workspace restored.");
      } else if (kind === "clear") {
        update((d) => {
          d.transactions = [];
          d.accounts = [];
          d.budgets = [];
          d.goals = [];
          d.contributions = [];
          d.bills = [];
          d.preferences.demo = false;
          d.preferences.onboarded = true;
        });
        success("Financial data cleared. Add an account to begin again.");
      } else if (kind === "restore") {
        replace(modal.item as Database);
        success("Backup restored.");
      } else if (kind === "duplicateBudget") {
        const date = new Date(db.preferences.month + "-02T12:00:00Z");
        date.setUTCMonth(date.getUTCMonth() - 1);
        const prev = date.toISOString().slice(0, 7);
        update((d) => {
          const old = d.budgets.filter(
            (b) => b.month === prev && b.currency === d.preferences.currency,
          );
          d.budgets = d.budgets.filter(
            (b) =>
              b.month !== d.preferences.month ||
              b.currency !== d.preferences.currency,
          );
          d.budgets.push(
            ...old.map((b) => ({
              ...b,
              id: uid(),
              month: d.preferences.month,
            })),
          );
        });
        success(
          "Last month’s allocations copied. Spending records are unchanged.",
        );
      }
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const remove = () => {
    setError("");
    try {
      update((d) => {
        if (kind === "transaction") {
          d.transactions = d.transactions.filter((t) => t.id !== item?.id);
          d.contributions = d.contributions.filter(
            (c) => c.transactionId !== item?.id,
          );
        }
        if (kind === "budget")
          d.budgets = d.budgets.filter((b) => b.id !== item?.id);
        if (kind === "goal") {
          d.goals = d.goals.filter((g) => g.id !== item?.id);
          d.contributions = d.contributions.filter(
            (c) => c.goalId !== item?.id,
          );
        }
        if (kind === "bill") d.bills = d.bills.filter((b) => b.id !== item?.id);
      });
      success(
        kind === "goal"
          ? "Goal removed. Recorded transfers are kept."
          : "Record deleted.",
      );
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const accountCurrency =
    db.accounts.find((a) => a.id === account)?.currency ||
    db.preferences.currency;
  const goalAccount = db.accounts.find(
    (a) => a.id === db.goals.find((g) => g.id === goalId)?.accountId,
  );
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className={`sheet ${kind === "transaction" ? "transaction-sheet" : ""}`}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
      >
        <div className="sheet-header">
          <div>
            <span className="eyebrow">FT$ PERSONAL</span>
            <h2 id="sheet-title">{titles[kind] || "Your workspace"}</h2>
          </div>
          <button
            className="icon-button close-sheet"
            aria-label="Close dialog"
            onClick={close}
          >
            <Icon name="X" size={22} />
          </button>
        </div>
        {kind === "payBill" ? (
          <div className="sheet-content">
            <div className="pay-summary">
              <BadgeIcon name="CalendarCheck" />
              <h3>{String(item?.name)}</h3>
              <strong>
                {money(
                  Number(item?.amount),
                  db.accounts.find((a) => a.id === item?.accountId)?.currency,
                )}
              </strong>
              <p>Due {String(item?.due)}</p>
            </div>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={createExpense}
                onChange={(e) => setCreateExpense(e.target.checked)}
              />
              <span>
                <strong>Record an expense too</strong>
                <small>
                  Leave this off if you already recorded the payment.
                </small>
              </span>
            </label>
            <div className="info-note">
              <Icon name="Info" size={17} />
              <span>
                The next due date moves forward automatically. Each bill
                occurrence can create only one linked expense.
              </span>
            </div>
            <button
              className="button primary full"
              onClick={() => paidBill(modal.item as Bill, createExpense)}
            >
              <Icon name="Check" size={18} />
              Confirm payment
            </button>
          </div>
        ) : (
          <form id="workspace-form" onSubmit={submit} className="sheet-content">
            {kind === "transaction" && (
              <>
                <div className="segment type-tabs">
                  {(["expense", "income", "transfer"] as const).map((t) => (
                    <button
                      type="button"
                      key={t}
                      className={type === t ? "selected" : ""}
                      onClick={() => {
                        setType(t);
                        if (t === "income") setCategory("salary");
                        else if (t === "expense") setCategory("groceries");
                      }}
                    >
                      {t[0].toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
                <div className="amount-entry">
                  <span>
                    {accountCurrency === "ZAR"
                      ? "R"
                      : accountCurrency === "LSL"
                        ? "M"
                        : accountCurrency === "GBP"
                          ? "£"
                          : accountCurrency === "EUR"
                            ? "€"
                            : "$"}
                  </span>
                  <input
                    aria-label="Transaction amount"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    maxLength={13}
                  />
                  <small>{accountCurrency}</small>
                </div>
                {!db.accounts.length && (
                  <div className="alert">
                    Add an account in Settings → Accounts & cash wallets before
                    recording a transaction.
                  </div>
                )}
                {type !== "transfer" && (
                  <div className="category-picker">
                    <label className="field-label">Category</label>
                    <button
                      type="button"
                      className="picker-button"
                      onClick={() => setShowCategories(!showCategories)}
                      aria-expanded={showCategories}
                    >
                      <BadgeIcon
                        name={
                          db.categories.find((c) => c.id === category)?.icon ||
                          "Shapes"
                        }
                      />
                      <strong>
                        {db.categories.find((c) => c.id === category)?.name ||
                          "Choose category"}
                      </strong>
                      <Icon name="ChevronDown" size={18} />
                    </button>
                    {showCategories && (
                      <div className="category-options">
                        <label className="search-input">
                          <Icon name="Search" size={16} />
                          <input
                            value={catSearch}
                            onChange={(e) => setCatSearch(e.target.value)}
                            placeholder="Search categories…"
                            aria-label="Search categories"
                          />
                        </label>
                        {!catSearch && <small>RECENTLY USED</small>}
                        <div>
                          {[...db.categories]
                            .sort((a, b) => {
                              const last = (id: string) =>
                                Math.max(
                                  -1,
                                  ...db.transactions.map((t, i) =>
                                    t.categoryId === id ? i : -1,
                                  ),
                                );
                              return last(b.id) - last(a.id);
                            })
                            .filter(
                              (c) =>
                                c.id !== "transfer" &&
                                c.name
                                  .toLowerCase()
                                  .includes(catSearch.toLowerCase()),
                            )
                            .map((c) => (
                              <button
                                type="button"
                                className={c.id === category ? "chosen" : ""}
                                key={c.id}
                                onClick={() => {
                                  setCategory(c.id);
                                  setShowCategories(false);
                                }}
                              >
                                <Icon name={c.icon} size={17} />
                                {c.name}
                                {c.id === category && (
                                  <Icon name="Check" size={15} />
                                )}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                <div className="form-two">
                  {field(
                    type === "income" ? "Into account" : "From account",
                    <select
                      value={account}
                      onChange={(e) => setAccount(e.target.value)}
                      required
                    >
                      <option value="" disabled>
                        Choose account
                      </option>
                      {db.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} · {a.currency}
                        </option>
                      ))}
                    </select>,
                  )}
                  {type === "transfer"
                    ? accountSelect(
                        "toAccountId",
                        "To account",
                        transaction?.toAccountId ||
                          db.accounts.find(
                            (a) =>
                              a.id !== account &&
                              a.currency === accountCurrency,
                          )?.id ||
                          "",
                        (a) =>
                          a.id !== account && a.currency === accountCurrency,
                      )
                    : field(
                        "Date",
                        <input
                          type="date"
                          name="date"
                          required
                          defaultValue={transaction?.date || dateNow()}
                        />,
                      )}
                </div>
                {type === "transfer" &&
                  field(
                    "Date",
                    <input
                      type="date"
                      name="date"
                      required
                      defaultValue={transaction?.date || dateNow()}
                    />,
                  )}
                <details className="notes-details" open={!!transaction}>
                  <summary>
                    Description & notes <Icon name="Plus" size={15} />
                  </summary>
                  {text(
                    "description",
                    "Description (optional)",
                    transaction?.description || "",
                    false,
                  )}
                  {field(
                    "Notes (optional)",
                    <textarea
                      name="notes"
                      defaultValue={transaction?.notes || ""}
                      maxLength={500}
                    />,
                  )}
                </details>
                <div className="keypad" aria-label="Amount keypad">
                  {[
                    "1",
                    "2",
                    "3",
                    "4",
                    "5",
                    "6",
                    "7",
                    "8",
                    "9",
                    ".",
                    "0",
                    "back",
                  ].map((k) => (
                    <button
                      type="button"
                      key={k}
                      aria-label={
                        k === "back"
                          ? "Delete last digit"
                          : k === "."
                            ? "Decimal point"
                            : k
                      }
                      onClick={() =>
                        setAmount((v) =>
                          k === "back"
                            ? v.slice(0, -1)
                            : k === "."
                              ? v.includes(".")
                                ? v
                                : v + "."
                              : v.length >= 13
                                ? v
                                : v === "0"
                                  ? k
                                  : v + k,
                        )
                      }
                    >
                      {k === "back" ? <Icon name="Delete" size={24} /> : k}
                    </button>
                  ))}
                </div>
              </>
            )}
            {kind === "account" && (
              <>
                {text("name", "Account name", item?.name || "")}
                {field(
                  "Account type",
                  <select
                    name="type"
                    defaultValue={String(item?.type || "Bank account")}
                  >
                    {Object.keys(accountIcons).map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>,
                )}
                {decimal(
                  "openingBalance",
                  "Opening balance",
                  item ? moneyValue(Number(item.openingBalance)) : "0",
                  true,
                )}
                {field(
                  "Currency",
                  <select
                    name="currency"
                    defaultValue={String(
                      item?.currency || db.preferences.currency,
                    )}
                  >
                    {currencies.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>,
                )}
                <p className="form-help">
                  Use a negative opening balance for money owed on a credit
                  card. Recorded transactions adjust this balance automatically.
                </p>
              </>
            )}
            {kind === "goal" && (
              <>
                {text("name", "What are you saving for?", item?.name || "")}
                {decimal(
                  "target",
                  "Target amount",
                  item ? moneyValue(Number(item.target)) : "",
                )}
                {field(
                  "Target date",
                  <input
                    type="date"
                    name="date"
                    defaultValue={String(item?.date || "2027-06-30")}
                    required
                  />,
                )}
                {accountSelect(
                  "accountId",
                  "Linked account",
                  String(
                    item?.accountId ||
                      db.accounts.find((a) => a.type === "Savings account")
                        ?.id ||
                      db.accounts[0]?.id ||
                      "",
                  ),
                )}
                {field(
                  "Goal icon",
                  <select
                    name="icon"
                    defaultValue={String(item?.icon || "Goal")}
                  >
                    {[
                      ["Goal", "Goal"],
                      ["ShieldCheck", "Emergency fund"],
                      ["Laptop", "Laptop"],
                      ["Plane", "Travel"],
                      ["House", "Home"],
                      ["GraduationCap", "Education"],
                    ].map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>,
                )}
              </>
            )}
            {kind === "contribution" && (
              <>
                {field(
                  "Savings goal",
                  <select
                    value={goalId}
                    onChange={(e) => setGoalId(e.target.value)}
                    required
                  >
                    <option value="" disabled>
                      Choose a goal
                    </option>
                    {db.goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>,
                )}
                {decimal(
                  "amount",
                  `Contribution amount · ${goalAccount?.currency || db.preferences.currency}`,
                )}
                {accountSelect(
                  "fromAccountId",
                  "Move money from",
                  db.accounts.find(
                    (a) =>
                      a.id !== goalAccount?.id &&
                      a.currency === goalAccount?.currency,
                  )?.id || "",
                  (a) =>
                    a.id !== goalAccount?.id &&
                    a.currency === goalAccount?.currency,
                )}
                {field(
                  "Date",
                  <input
                    name="date"
                    type="date"
                    defaultValue={dateNow()}
                    required
                  />,
                )}
                <p className="form-help">
                  This records a transfer to{" "}
                  {goalAccount?.name || "your linked savings account"}. Your
                  contribution is saved without creating an expense.
                </p>
              </>
            )}
            {kind === "budget" && (
              <>
                {categorySelect(String(item?.categoryId || "groceries"))}
                {decimal(
                  "amount",
                  `Allocation · ${db.preferences.currency}`,
                  item ? moneyValue(Number(item.amount)) : "",
                )}
                <p className="form-help">
                  Set the amount you want to allocate for {db.preferences.month}
                  . You can adjust it whenever your plans change.
                </p>
              </>
            )}
            {kind === "bill" && (
              <>
                {text("name", "Payment name", item?.name || "")}
                {decimal(
                  "amount",
                  "Payment amount",
                  item ? moneyValue(Number(item.amount)) : "",
                )}
                {categorySelect(String(item?.categoryId || "subscriptions"))}
                {accountSelect(
                  "accountId",
                  "Paid from",
                  String(item?.accountId || db.accounts[0]?.id || ""),
                )}
                <div className="form-two">
                  {field(
                    "Next due date",
                    <input
                      name="due"
                      type="date"
                      required
                      defaultValue={String(item?.due || dateNow())}
                    />,
                  )}
                  {field(
                    "Repeats",
                    <select
                      name="frequency"
                      defaultValue={String(item?.frequency || "Monthly")}
                    >
                      <option>Monthly</option>
                      <option>Weekly</option>
                      <option>Yearly</option>
                    </select>,
                  )}
                </div>
              </>
            )}
            {kind === "profile" && (
              <>
                <div className="form-two profile-name-fields">
                  {field("First name", <input name="firstName" autoComplete="given-name" defaultValue={profileDetails(db.preferences).firstName} maxLength={80} required />)}
                  {field("Surname", <input name="lastName" autoComplete="family-name" defaultValue={profileDetails(db.preferences).lastName} maxLength={80} />)}
                </div>
                {field("Preferred name (optional)", <input name="preferredName" defaultValue={profileDetails(db.preferences).preferredName} maxLength={80} />)}
                <p className="form-help">Your preferred name appears in the Home greeting. Your full name stays in your profile.</p>
              </>
            )}
            {kind === "moneyPreferences" && (
              <>
                {field(
                  "Display currency",
                  <select
                    name="currency"
                    defaultValue={db.preferences.currency}
                  >
                    {currencies.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>,
                )}
                {decimal(
                  "income",
                  "Monthly income estimate",
                  moneyValue(db.preferences.incomeEstimate),
                )}
                {field(
                  "Number format",
                  <select
                    name="numberFormat"
                    defaultValue={db.preferences.numberFormat || "en-GB"}
                  >
                    <option value="en-GB">1,234.56</option>
                    <option value="en-ZA">1 234,56</option>
                  </select>,
                )}
                <p className="form-help">
                  Only accounts and transactions in your selected currency are
                  included in dashboard totals. Amounts are never converted
                  automatically.
                </p>
              </>
            )}
            {kind === "cycle" && (
              <>
                {field(
                  "Monthly cycle starts on",
                  <select
                    name="cycleDay"
                    defaultValue={db.preferences.cycleDay}
                  >
                    {Array.from({ length: 28 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Day {i + 1}
                      </option>
                    ))}
                  </select>,
                )}
                <p className="form-help">
                  Your selected month begins on this day and ends before the
                  same day next month. Budgets and totals use the same cycle.
                </p>
              </>
            )}
            {kind === "limit" && (
              <>
                {decimal(
                  "amount",
                  `Overall monthly spending limit · ${db.preferences.currency}`,
                  moneyValue(
                    db.preferences.limits?.[db.preferences.currency] ??
                      (db.preferences.currency === "ZAR"
                        ? db.preferences.monthlyLimit
                        : 0),
                  ),
                )}
                <p className="form-help">
                  This is your total spending guide. Category allocations are
                  managed separately.
                </p>
              </>
            )}
            {kind === "category" && (
              <>
                {text("name", "Category name", item?.name || "")}
                {field(
                  "Icon",
                  <select
                    name="icon"
                    defaultValue={String(item?.icon || "Shapes")}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.icon}>
                        {c.name}
                      </option>
                    ))}
                  </select>,
                )}
                {field(
                  "Chart colour",
                  <input
                    name="color"
                    type="color"
                    defaultValue={String(item?.color || "#819764")}
                  />,
                )}
              </>
            )}
            {kind === "onboarding" && (
              <>
                <div className="onboarding-intro">
                  <BadgeIcon name="Sprout" />
                  <p>
                    Know where your money goes. Start with one account and build
                    from there.
                  </p>
                </div>
                <div className="alert subtle">
                  Setting up replaces the fictional demo and any existing
                  records. Download a backup from Settings first if you want to
                  keep them.
                </div>
                <div className="form-two profile-name-fields">
                  {field("First name", <input name="firstName" autoComplete="given-name" defaultValue={db.preferences.demo && db.preferences.name === "Allan" ? "" : profileDetails(db.preferences).firstName} maxLength={80} required />)}
                  {field("Surname", <input name="lastName" autoComplete="family-name" defaultValue={db.preferences.demo && db.preferences.name === "Allan" ? "" : profileDetails(db.preferences).lastName} maxLength={80} />)}
                </div>
                <div className="form-two">
                  {field(
                    "Currency",
                    <select name="currency" defaultValue="ZAR">
                      {currencies.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>,
                  )}
                  {field(
                    "Budget cycle start",
                    <select name="cycleDay" defaultValue="1">
                      {Array.from({ length: 28 }, (_, i) => (
                        <option key={i + 1} value={i + 1}>
                          Day {i + 1}
                        </option>
                      ))}
                    </select>,
                  )}
                </div>
                {text("accountName", "First account name", "Main account")}
                {decimal("openingBalance", "Opening balance", "0")}
                <div className="form-two">
                  {decimal("income", "Monthly income estimate", "18500")}
                  {decimal("budget", "Monthly spending limit", "13000")}
                </div>
                <label className="checkbox-field">
                  <input type="checkbox" name="initialBudgets" />
                  <span>
                    <strong>Add suggested category budgets</strong>
                    <small>
                      Optional starting allocations. Adjust them any time.
                    </small>
                  </span>
                </label>
              </>
            )}
            {["reset", "clear", "restore", "duplicateBudget"].includes(
              kind,
            ) && (
              <>
                <div className="confirm-icon">
                  <BadgeIcon
                    name={
                      kind === "duplicateBudget"
                        ? "Copy"
                        : kind === "restore"
                          ? "DatabaseBackup"
                          : "RotateCcw"
                    }
                  />
                </div>
                <p className="confirm-copy">
                  {kind === "reset"
                    ? "This replaces your current workspace with the original fictional transactions, accounts, budgets and goals. Download a backup first if you want to keep your records."
                    : kind === "clear"
                      ? "This removes all accounts, transactions, budgets, goals and bills from this browser. Your profile and preferences stay. This cannot be undone without a backup."
                      : kind === "restore"
                        ? "This replaces all current records with the selected backup. Your existing workspace will be overwritten."
                        : "This replaces category allocations for the selected month and currency with the previous month’s amounts. Transactions stay as recorded."}
                </p>
              </>
            )}
            {error && (
              <div className="form-error" role="alert">
                <Icon name="CircleAlert" size={18} />
                {error}
              </div>
            )}
            <button
              className="button primary full save-button"
              type="submit"
              disabled={
                (["transaction", "goal", "bill"].includes(kind) &&
                  !db.accounts.length) ||
                (kind === "contribution" && !db.goals.length)
              }
            >
              <Icon
                name={
                  ["reset", "clear", "restore", "duplicateBudget"].includes(
                    kind,
                  )
                    ? "Check"
                    : "Check"
                }
                size={18}
              />
              {kind === "transaction"
                ? `Save ${type}`
                : kind === "onboarding"
                  ? "Create my workspace"
                  : kind === "reset"
                    ? "Reset demonstration data"
                    : kind === "clear"
                      ? "Clear all financial data"
                      : kind === "restore"
                        ? "Restore backup"
                        : kind === "duplicateBudget"
                          ? "Copy budget allocations"
                          : kind === "contribution"
                            ? "Record contribution"
                            : "Save changes"}
            </button>
            {item &&
              ["transaction", "budget", "goal", "bill"].includes(kind) && (
                <DeleteButton
                  onDelete={remove}
                  label={`Delete ${kind === "transaction" ? "transaction" : kind === "goal" ? "goal" : kind === "bill" ? "recurring bill" : "budget"}`}
                />
              )}
            {[
              "reset",
              "clear",
              "restore",
              "duplicateBudget",
              "onboarding",
            ].includes(kind) && (
              <button
                type="button"
                className="button secondary full"
                onClick={close}
              >
                {kind === "onboarding"
                  ? "Keep exploring the demo"
                  : "Keep my current records"}
              </button>
            )}
          </form>
        )}
        {kind === "transaction" && (
          <div className="entry-footer">
            <button
              className="button primary full"
              type="submit"
              form="workspace-form"
              disabled={!db.accounts.length}
            >
              <Icon name="Check" size={18} />
              Save {type}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
function DeleteButton({
  onDelete,
  label,
}: {
  onDelete: () => void;
  label: string;
}) {
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <div className="delete-confirm">
      <span>This cannot be undone.</span>
      <button type="button" className="text-button danger" onClick={onDelete}>
        Confirm deletion
      </button>
      <button
        type="button"
        className="text-button"
        onClick={() => setConfirm(false)}
      >
        Cancel
      </button>
    </div>
  ) : (
    <button
      type="button"
      className="text-button danger delete-button"
      onClick={() => setConfirm(true)}
    >
      <Icon name="Trash2" size={16} />
      {label}
    </button>
  );
}
