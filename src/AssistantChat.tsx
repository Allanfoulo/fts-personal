import { useEffect, useState, type FormEvent } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { useUIMessages } from "@convex-dev/agent/react";
import { api } from "../convex/_generated/api";
import type { Database } from "./data";
import { uid } from "./data";
import { minor, money } from "./finance";
import { transactionFromAssistantDraft, type AssistantDraft } from "./domain/assistantTransaction";
import { Icon } from "./ui";

function messageText(text: string) {
  try {
    const value: unknown = JSON.parse(text);
    if (value && typeof value === "object" && "reply" in value && typeof value.reply === "string") return value.reply;
  } catch { /* Ordinary chat text. */ }
  return text;
}

function Conversation({ threadId, db, update }: { threadId: string; db: Database; update: (fn: (data: Database) => void) => void }) {
  const { results, status, loadMore } = useUIMessages(api.assistant.messages, { threadId }, { initialNumItems: 30 });
  const send = useAction(api.assistantAction.reply);
  const [prompt, setPrompt] = useState("");
  const [draft, setDraft] = useState<AssistantDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    setDraft(null);
    try {
      const response = await send({ threadId, prompt: text });
      setPrompt("");
      setDraft(response.draft);
      if (!response.draft) setNotice(response.reply);
    } catch (cause) {
      setError((cause as Error).message || "The assistant could not respond. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function saveDraft() {
    if (!draft) return;
    try {
      const transaction = transactionFromAssistantDraft(db, draft, uid());
      update(data => { data.transactions.push(transaction); });
      setDraft(null);
      setNotice("Transaction recorded. Your account balance and category budget have updated.");
      setError("");
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  const account = db.accounts.find(a => a.id === draft?.accountId);
  const category = db.categories.find(c => c.id === draft?.categoryId);
  const messages = [...results].sort((a, b) => a.order - b.order);

  return <div className="assistant-layout">
    <section className="panel assistant-panel" aria-label="Money assistant conversation">
      <div className="assistant-intro"><Icon name="Sparkles" size={20} /><span><strong>Talk through a transaction</strong><small>Try “I spent R250 at the garage using cash.”</small></span></div>
      <div className="assistant-messages" aria-live="polite">
        {status === "CanLoadMore" && <button className="text-button" onClick={() => loadMore(30)}>Load earlier messages</button>}
        {!messages.length && <p className="assistant-empty">Tell me what happened. I’ll prepare the entry and ask before saving it.</p>}
        {messages.map(message => <div key={message.key} className={`assistant-bubble ${message.role === "user" ? "from-user" : "from-assistant"}`}>
          {messageText(message.text || "")}
        </div>)}
        {busy && <div className="assistant-bubble from-assistant">Working on your entry…</div>}
      </div>
      <form className="assistant-composer" onSubmit={submit}>
        <label htmlFor="assistant-message">Your message</label>
        <textarea id="assistant-message" value={prompt} onChange={event => setPrompt(event.target.value)} maxLength={1000} rows={2} placeholder="I paid R250 for petrol from my cash wallet…" disabled={busy || db.preferences.privacy} />
        <button className="button primary" disabled={!prompt.trim() || busy || db.preferences.privacy}>{busy ? "Thinking…" : "Send"}</button>
      </form>
      <p className="assistant-data-note">Your messages and conversation history go to OpenRouter. Stored account names and budget figures stay in Convex.</p>
      {db.preferences.privacy && <p className="settings-copy">Turn off Hide monetary amounts to use the assistant.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="assistant-notice" role="status">{notice}</p>}
    </section>
    {draft && <section className="panel assistant-review" aria-label="Review transaction draft">
      <div className="assistant-review-heading"><Icon name="CheckCircle2" size={20} /><h2>Review before saving</h2></div>
      <p>The assistant has prepared an entry. Adjust any detail before you record it.</p>
      <div className="assistant-review-grid">
        <label>Amount<input inputMode="decimal" value={draft.amount} onChange={event => setDraft({ ...draft, amount: event.target.value })} /></label>
        <label>Type<select value={draft.type} onChange={event => setDraft({ ...draft, type: event.target.value as AssistantDraft["type"] })}><option value="expense">Expense</option><option value="income">Income</option><option value="transfer">Transfer</option></select></label>
        <label>{draft.type === "income" ? "Into account" : "From account"}<select value={draft.accountId} onChange={event => setDraft({ ...draft, accountId: event.target.value })}>{db.accounts.map(a => <option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</select></label>
        {draft.type === "transfer" ? <label>To account<select value={draft.toAccountId ?? ""} onChange={event => setDraft({ ...draft, toAccountId: event.target.value })}><option value="">Choose account</option>{db.accounts.filter(a => a.id !== draft.accountId && a.currency === account?.currency).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label> : <label>Category<select value={draft.categoryId} onChange={event => setDraft({ ...draft, categoryId: event.target.value })}>{db.categories.filter(c => c.id !== "transfer").map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        <label>Date<input type="date" value={draft.date} onChange={event => setDraft({ ...draft, date: event.target.value })} /></label>
        <label>Description<input value={draft.description} maxLength={120} onChange={event => setDraft({ ...draft, description: event.target.value })} /></label>
      </div>
      <p className="assistant-review-summary">{draft.type === "expense" ? "This will count toward" : draft.type === "transfer" ? "Transfers stay outside" : "Income will be added to"} {draft.type === "expense" ? `${category?.name || "this category"} spending and its budget.` : draft.type === "transfer" ? "income and spending totals." : `${account?.name || "the selected account"}.`} {account && draft.type === "expense" && Number.isFinite(minor(draft.amount)) ? `Amount: ${money(minor(draft.amount), account.currency)}.` : ""}</p>
      <div className="assistant-review-actions"><button className="button secondary" onClick={() => setDraft(null)}>Discard</button><button className="button primary" onClick={saveDraft}>Record transaction</button></div>
    </section>}
  </div>;
}

export default function AssistantChat({ db, update }: { db: Database; update: (fn: (data: Database) => void) => void }) {
  const threadId = useQuery(api.assistant.thread);
  const ensureThread = useMutation(api.assistant.ensureThread);
  const [error, setError] = useState("");
  useEffect(() => {
    if (threadId === null) void ensureThread().catch(cause => setError((cause as Error).message));
  }, [threadId, ensureThread]);
  if (error) return <div className="alert" role="alert">{error}</div>;
  if (!threadId) return <div className="panel assistant-panel" role="status">Opening your conversation…</div>;
  return <Conversation threadId={threadId} db={db} update={update} />;
}
