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
  const write = useMutation(api.workspace.write);
  const { signOut } = useAuthActions();
  const revision = useRef(0);
  const lastSeenRevision = useRef<number | null>(null);
  const pendingWrites = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [error, setError] = useState("");
  const [appKey, setAppKey] = useState(0);
  const local = storedLocalData();

  useEffect(() => {
    if (!remote) return;
    if (lastSeenRevision.current !== null && remote.revision > revision.current && pendingWrites.current === 0) {
      revision.current = remote.revision;
      setAppKey(remote.revision);
    }
    lastSeenRevision.current = remote.revision;
  }, [remote]);

  const save = useCallback((data: Database) => {
    if (!isDatabase(data)) return Promise.reject(new Error("Invalid workspace. Changes were not saved."));
    pendingWrites.current += 1;
    const next = queue.current.catch(() => undefined).then(async () => {
      revision.current = await write({ data: JSON.stringify(data), expectedRevision: revision.current });
    }).finally(() => { pendingWrites.current -= 1; });
    queue.current = next;
    return next;
  }, [write]);

  if (remote === undefined) return <main className="cloud-entry" role="status">Loading your workspace…</main>;
  if (remote === null) return <main className="cloud-entry"><div className="cloud-card">
    <div className="cloud-brand">FT<span>$</span> Personal</div>
    <h1>Set up your workspace</h1>
    <p>Choose the starting point for this account.</p>
    {error && <div className="form-error" role="alert">{error}</div>}
    {local && <button className="button primary full" onClick={() => save(local).catch((cause: Error) => setError(cause.message))}>Bring in this device’s data</button>}
    <button className="button secondary full" onClick={() => save(emptyWorkspace()).catch((cause: Error) => setError(cause.message))}>Start with an empty workspace</button>
    <button className="text-button" onClick={() => save(createDemo()).catch((cause: Error) => setError(cause.message))}>Explore demonstration data</button>
    <button className="text-button" onClick={() => void signOut()}>Sign out</button>
  </div></main>;

  let data: Database;
  try {
    data = JSON.parse(remote.data);
    if (!isDatabase(data)) throw new Error("Invalid workspace");
  } catch {
    return <main className="cloud-entry"><div className="cloud-card"><h1>Workspace unavailable</h1><p>The stored data could not be read. Contact support before making changes.</p><button className="button secondary" onClick={() => void signOut()}>Sign out</button></div></main>;
  }
  if (revision.current === 0) revision.current = remote.revision;
  return <App key={appKey} initialData={data} persist={save} signedIn signOut={() => void signOut()} accountSettings={<PasswordSettings />} aiInsight={privacy => <AiInsight privacy={privacy} />} />;
}

export default function CloudApp() {
  if (window.location.pathname === "/validate-email") return <ValidateEmail />;
  if (window.location.pathname === "/reset-password") return <ResetPassword />;
  if (window.location.pathname === "/confirm-email-change") return <ConfirmEmailChange />;
  return <>
    <AuthLoading><main className="cloud-entry" role="status">Connecting securely…</main></AuthLoading>
    <Unauthenticated><AuthScreen /></Unauthenticated>
    <Authenticated><Workspace /></Authenticated>
  </>;
}
