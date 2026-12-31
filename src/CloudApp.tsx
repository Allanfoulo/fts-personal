import { useCallback, useEffect, useRef, useState } from "react";
import { Authenticated, AuthLoading, Unauthenticated, useMutation, useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password";
import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { api } from "../convex/_generated/api";
import App from "./App";
import PasswordSettings from "./PasswordSettings";
import AiInsight from "./AiInsight";
import { ConfirmEmailChange, EmailEntry, ResetPassword, ValidateEmail } from "./EmailAuth";
import { createDemo, isDatabase, type Database } from "./data";
import { download } from "./App";
import {
  cacheRemoteWorkspace, clearActiveOfflineWorkspace, markOfflineSynced,
  readActiveOfflineWorkspace, readOfflineWorkspace, saveOfflineChange,
} from "./offlineWorkspace";

type SyncState = "synced" | "pending" | "syncing" | "offline" | "conflict" | "error";

function syncNotice(state: SyncState): string | undefined {
  switch (state) {
    case "offline": return "Offline. Changes are saved on this device and will sync when you reconnect.";
    case "pending": return "Changes saved on this device. Waiting to sync.";
    case "syncing": return "Syncing changes to your workspace…";
    case "conflict": return "This workspace changed on another device. Your offline changes are safe here. Export a backup before resolving the conflict.";
    case "error": return "Changes are saved on this device, but syncing needs attention. Reconnect and try again.";
    default: return undefined;
  }
}

function AuthScreen() {
  const [method, setMethod] = useState<"username" | "email">("username");
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const login = useSignInWithUsernamePassword(api.auth);
  const signup = useSignUpWithUsernamePassword(api.auth);
  const pending = login.pending || signup.pending;

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    try {
      if (mode === "signIn") {
        const result = await login.signIn({ username, password });
        if (result.status === "complete") return;
        switch (result.userError.error) {
          case "USER_NOT_FOUND": setError("No account exists with that username."); break;
          case "INVALID_CREDENTIALS": setError("Incorrect username or password."); break;
          case "PASSWORD_TOO_SHORT": setError(`Password must be at least ${result.userError.minimumLength} characters.`); break;
          case "PASSWORD_TOO_LONG": setError(`Password must be at most ${result.userError.maximumLength} characters.`); break;
          case "PASSWORD_HAS_SURROUNDING_WHITESPACE": setError("Password can't start or end with whitespace."); break;
          case "RATE_LIMITED": setError(`Too many attempts. Try again in ${Math.ceil(result.userError.retryAfterMs / 1000)} seconds.`); break;
          case "OTHER_ERROR": setError("Sign-in failed. Please try again."); break;
          default: result.userError satisfies never;
        }
      } else {
        const result = await signup.signUp({ username, password });
        if (result.status === "complete") return;
        switch (result.userError.error) {
          case "USERNAME_TAKEN": setError("That username is already taken."); break;
          case "USERNAME_TOO_SHORT": setError(`Username must be at least ${result.userError.minimumLength} characters.`); break;
          case "USERNAME_TOO_LONG": setError(`Username must be at most ${result.userError.maximumLength} characters.`); break;
          case "USERNAME_HAS_SURROUNDING_WHITESPACE": setError("Username can't start or end with whitespace."); break;
          case "USERNAME_HAS_INVALID_CHARACTERS": setError("Username contains characters that aren't allowed."); break;
          case "PASSWORD_TOO_SHORT": setError(`Password must be at least ${result.userError.minimumLength} characters.`); break;
          case "PASSWORD_TOO_LONG": setError(`Password must be at most ${result.userError.maximumLength} characters.`); break;
          case "PASSWORD_HAS_SURROUNDING_WHITESPACE": setError("Password can't start or end with whitespace."); break;
          case "PASSWORD_TOO_COMMON": setError("Choose a less common password."); break;
          case "OTHER_ERROR": setError("Sign-up failed. Please try again."); break;
          default: result.userError satisfies never;
        }
      }
    } catch {
      setError("Could not connect. Check your connection and try again.");
    }
  };

  if (method === "email") return <EmailEntry onUseUsername={() => setMethod("username")} />;
  return <main className="cloud-entry">
    <div className="cloud-card">
      <div className="cloud-brand">FT<span>$</span> Personal</div>
      <h1>{mode === "signIn" ? "Welcome back" : "Create your account"}</h1>
      <p>Keep your accounts, budgets and goals together across your devices.</p>
      <form onSubmit={submit}>
        <label>Username<input id="username" name="username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required disabled={pending} /></label>
        <label>Password<input id="password" name="password" type="password" autoComplete={mode === "signIn" ? "current-password" : "new-password"} value={password} onChange={event => setPassword(event.target.value)} minLength={mode === "signUp" ? DEFAULT_MIN_PASSWORD_LENGTH : undefined} required disabled={pending} /></label>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="button primary full" disabled={pending}>{pending ? "Connecting…" : mode === "signIn" ? "Sign in" : "Create account"}</button>
      </form>
      <div className="cloud-links">
        <button className="text-button" onClick={() => { setMode(mode === "signIn" ? "signUp" : "signIn"); setError(""); }}>
          {mode === "signIn" ? "Create an account" : "Already have an account? Sign in"}
        </button>
        <button className="text-button" onClick={() => setMethod("email")}>Use email instead</button>
      </div>
    </div>
  </main>;
}

function storedLocalData(): Database | null {
  try {
    const value = localStorage.getItem("fts-personal-v1");
    if (!value) return null;
    const data: unknown = JSON.parse(value);
    return isDatabase(data) ? data : null;
  } catch { return null; }
}

function emptyWorkspace(): Database {
  const data = createDemo();
  data.accounts = [];
  data.transactions = [];
  data.budgets = [];
  data.goals = [];
  data.contributions = [];
  data.bills = [];
  data.preferences.name = "You";
  delete data.preferences.firstName;
  delete data.preferences.lastName;
  delete data.preferences.preferredName;
  data.preferences.demo = false;
  data.preferences.onboarded = false;
  return data;
}

function Workspace() {
  const remote = useQuery(api.workspace.read);
  const user = useQuery(api.currentUser.loggedInUser);
  const write = useMutation(api.workspace.write);
  const { signOut } = useAuthActions();
  const revision = useRef(0);
  const syncing = useRef(false);
  const [error, setError] = useState("");
  const [appKey, setAppKey] = useState(0);
  const [syncState, setSyncState] = useState<SyncState>("synced");
  const local = storedLocalData();

  const syncPending = useCallback(async (userId: string, serverRevision: number) => {
    if (syncing.current || !navigator.onLine) return;
    syncing.current = true;
    try {
      let knownRevision = serverRevision;
      while (navigator.onLine) {
        const cached = readOfflineWorkspace(userId);
        if (!cached?.pending) { setSyncState("synced"); break; }
        if (cached.revision !== knownRevision) { setSyncState("conflict"); break; }
        setSyncState("syncing");
        const nextRevision = await write({ data: JSON.stringify(cached.data), expectedRevision: knownRevision });
        revision.current = nextRevision;
        markOfflineSynced(userId, cached.data, nextRevision);
        knownRevision = nextRevision;
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "";
      setSyncState(!navigator.onLine ? "offline" : message.includes("Workspace changed on another device") ? "conflict" : "error");
    } finally { syncing.current = false; }
  }, [write]);

  useEffect(() => {
    if (remote === undefined || !user) return;
    let data: Database | null = null;
    if (remote) {
      try {
        const parsed: unknown = JSON.parse(remote.data);
        if (isDatabase(parsed)) data = parsed;
      } catch { /* Invalid server data is reported below. */ }
    }
    try {
      if (data) cacheRemoteWorkspace(user.id, user.identifier, data, remote!.revision);
      const cached = readOfflineWorkspace(user.id);
      if (cached?.pending) {
        setSyncState(navigator.onLine ? "pending" : "offline");
        void syncPending(user.id, Math.max(remote?.revision ?? 0, revision.current));
      } else if (remote && remote.revision > revision.current) {
        if (revision.current !== 0) setAppKey(remote.revision);
        revision.current = remote.revision;
        setSyncState("synced");
      }
    } catch { setSyncState("error"); }
  }, [remote, user, syncPending]);

  const save = useCallback((data: Database, previous?: Database) => {
    if (!isDatabase(data)) return Promise.reject(new Error("Invalid workspace. Changes were not saved."));
    if (!user) return Promise.reject(new Error("Your account is still loading."));
    try {
      saveOfflineChange(user.id, user.identifier, data, revision.current, previous);
      setSyncState(navigator.onLine ? "pending" : "offline");
      if (remote !== undefined && navigator.onLine) void syncPending(user.id, revision.current);
      return Promise.resolve();
    } catch (cause) { return Promise.reject(cause instanceof Error && cause.message.includes("another tab") ? cause : new Error("Changes could not be saved on this device. Export a backup before leaving.")); }
  }, [user, remote, syncPending]);

  if (remote === undefined || user === undefined) return <main className="cloud-entry" role="status">Loading your workspace…</main>;
  if (user === null) return <main className="cloud-entry" role="status">Please sign in again.</main>;
  const cached = readOfflineWorkspace(user.id);
  if (remote === null && !cached) return <main className="cloud-entry"><div className="cloud-card">
    <div className="cloud-brand">FT<span>$</span> Personal</div>
    <h1>Set up your workspace</h1>
    <p>Choose the starting point for this account.</p>
    {error && <div className="form-error" role="alert">{error}</div>}
    {local && <button className="button primary full" onClick={() => save(local).catch((cause: Error) => setError(cause.message))}>Bring in this device’s data</button>}
    <button className="button secondary full" onClick={() => save(emptyWorkspace()).catch((cause: Error) => setError(cause.message))}>Start with an empty workspace</button>
    <button className="text-button" onClick={() => save(createDemo()).catch((cause: Error) => setError(cause.message))}>Explore demonstration data</button>
    <button className="text-button" onClick={() => { clearActiveOfflineWorkspace(); void signOut(); }}>Sign out</button>
  </div></main>;

  let data: Database;
  try {
    data = (cached?.pending || remote === null) ? cached!.data : JSON.parse(remote.data);
    if (!isDatabase(data)) throw new Error("Invalid workspace");
  } catch {
    return <main className="cloud-entry"><div className="cloud-card"><h1>Workspace unavailable</h1><p>The stored data could not be read. Contact support before making changes.</p><button className="button secondary" onClick={() => void signOut()}>Sign out</button></div></main>;
  }
  if (revision.current === 0) revision.current = cached?.pending ? cached.revision : remote?.revision ?? 0;
  return <App key={appKey} initialData={data} persist={save} signedIn signOut={() => { clearActiveOfflineWorkspace(); void signOut(); }} accountSettings={<PasswordSettings />} aiInsight={privacy => <AiInsight privacy={privacy} />} syncNotice={syncNotice(syncState)} onExportPending={syncState === "conflict" ? () => {
    const pending = readOfflineWorkspace(user.id);
    if (pending) download(JSON.stringify(pending.data, null, 2), "fts-personal-offline-backup.json", "application/json");
  } : undefined} />;
}

function OfflineCopy() {
  const [active, setActive] = useState(readActiveOfflineWorkspace);
  if (!active) return <main className="cloud-entry"><div className="cloud-card"><div className="cloud-brand">FT<span>$</span> Personal</div><h1>You're offline</h1><p>Connect once and sign in to prepare this device for offline use.</p></div></main>;
  return <App initialData={active.data} persist={(data, previous) => {
    try {
      const next = saveOfflineChange(active.userId, active.identifier, data, active.revision, previous);
      setActive(next);
      return Promise.resolve();
    } catch (cause) { return Promise.reject(cause instanceof Error && cause.message.includes("another tab") ? cause : new Error("Changes could not be saved on this device. Export a backup before leaving.")); }
  }} signedIn offlineSession syncNotice={syncNotice("offline")} />;
}

export default function CloudApp() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  if (!online) return <OfflineCopy />;
  if (window.location.pathname === "/validate-email") return <ValidateEmail />;
  if (window.location.pathname === "/reset-password") return <ResetPassword />;
  if (window.location.pathname === "/confirm-email-change") return <ConfirmEmailChange />;
  return <>
    <AuthLoading><main className="cloud-entry" role="status">Connecting securely…</main></AuthLoading>
    <Unauthenticated><AuthScreen /></Unauthenticated>
    <Authenticated><Workspace /></Authenticated>
  </>;
}
