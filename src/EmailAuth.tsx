import { useState, type SubmitEvent } from "react";
import {
  useCompleteChangeEmail,
  useCompletePasswordRecovery,
  useCompleteSignUpWithEmailPassword,
  useSignInWithEmailPassword,
  useSignUpWithEmailPassword,
  useStartPasswordRecovery,
} from "@convex-dev/auth/methods/email-password/react";
import { api } from "../convex/_generated/api";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="cloud-entry"><div className="cloud-card">
    <div className="cloud-brand">FT<span>$</span> Personal</div>
    <h1>{title}</h1>
    {children}
  </div></main>;
}

export function EmailEntry({ onUseUsername }: { onUseUsername: () => void }) {
  const [mode, setMode] = useState<"signIn" | "signUp" | "forgot">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const login = useSignInWithEmailPassword(api.auth);
  const signup = useSignUpWithEmailPassword(api.auth);
  const recovery = useStartPasswordRecovery(api.auth);
  const pending = login.pending || signup.pending || recovery.pending;

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    try {
      if (mode === "forgot") {
        const result = await recovery.startPasswordRecovery({ email });
        if (result.success) { setSentTo(result.sentTo); return; }
        switch (result.userError.error) {
          case "INVALID_EMAIL": setError("Enter a valid email address."); break;
          case "EMAIL_NOT_FOUND": setError("No email account exists with that address."); break;
          case "RATE_LIMITED": setError(`Too many attempts. Try again in ${Math.ceil(result.userError.retryAfterMs / 1000)} seconds.`); break;
          case "OTHER_ERROR": setError("Could not send a reset link. Try again."); break;
          default: result.userError satisfies never;
        }
      } else if (mode === "signUp") {
        const result = await signup.signUp({ email, password });
        if (result.success) { setSentTo(email); return; }
        switch (result.userError.error) {
          case "INVALID_EMAIL": setError("Enter a valid email address."); break;
          case "EMAIL_TAKEN": setError("An account already exists with that email."); break;
          case "RATE_LIMITED": setError(`Too many attempts. Try again in ${Math.ceil(result.userError.retryAfterMs / 1000)} seconds.`); break;
          case "PASSWORD_TOO_SHORT": setError(`Use at least ${result.userError.minimumLength} characters.`); break;
          case "PASSWORD_TOO_LONG": setError(`Use at most ${result.userError.maximumLength} characters.`); break;
          case "PASSWORD_HAS_SURROUNDING_WHITESPACE": setError("Password can't start or end with whitespace."); break;
          case "PASSWORD_TOO_COMMON": setError("Choose a less common password."); break;
          case "OTHER_ERROR": setError("Could not create your account. Try again."); break;
          default: result.userError satisfies never;
        }
      } else {
        const result = await login.signIn({ email, password });
        if (result.status === "complete") return;
        switch (result.userError.error) {
          case "USER_NOT_FOUND": setError("No validated email account exists with that address."); break;
          case "INVALID_CREDENTIALS": setError("Incorrect email or password."); break;
          case "PASSWORD_TOO_SHORT": setError(`Password must be at least ${result.userError.minimumLength} characters.`); break;
          case "PASSWORD_TOO_LONG": setError(`Password must be at most ${result.userError.maximumLength} characters.`); break;
          case "PASSWORD_HAS_SURROUNDING_WHITESPACE": setError("Password can't start or end with whitespace."); break;
          case "RATE_LIMITED": setError(`Too many attempts. Try again in ${Math.ceil(result.userError.retryAfterMs / 1000)} seconds.`); break;
          case "OTHER_ERROR": setError("Could not sign in. Try again."); break;
          default: result.userError satisfies never;
        }
      }
    } catch {
      setError("Could not connect. Check your connection and try again.");
    }
  };

  const title = mode === "signUp" ? "Create an email account" : mode === "forgot" ? "Reset your password" : "Sign in with email";
  return <Card title={title}>
    {sentTo ? <p role="status">We sent a link to <strong>{sentTo}</strong>. Open it in this browser. The link expires after 10 minutes.</p> : <>
      <p>{mode === "forgot" ? "We'll send a recovery link to your verified email." : "A simple way to keep your money in perspective."}</p>
      <form onSubmit={submit}>
        <label>Email<input type="email" name="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} required disabled={pending} /></label>
        {mode !== "forgot" && <label>Password<input type="password" name="password" autoComplete={mode === "signUp" ? "new-password" : "current-password"} value={password} onChange={event => setPassword(event.target.value)} required disabled={pending} /></label>}
        {error && <div className="form-error" role="alert">{error}</div>}
        <button className="button primary full" disabled={pending}>{pending ? "Please wait…" : mode === "forgot" ? "Send reset link" : mode === "signUp" ? "Create account" : "Sign in"}</button>
      </form>
    </>}
    <div className="cloud-links">
      {mode === "signIn" && <button className="text-button" onClick={() => { setMode("forgot"); setError(""); }}>Forgot password?</button>}
      <button className="text-button" onClick={() => { setMode(mode === "signIn" ? "signUp" : "signIn"); setSentTo(""); setError(""); }}>{mode === "signIn" ? "Create an email account" : "Back to email sign in"}</button>
      <button className="text-button" onClick={onUseUsername}>Use username instead</button>
    </div>
  </Card>;
}

export function ValidateEmail() {
  const emailCode = new URLSearchParams(window.location.search).get("code");
  if (!emailCode) return <Card title="Incomplete link"><p>Use the full validation link from your email.</p><a href="/">Back to sign in</a></Card>;
  return <ValidateEmailCode emailCode={emailCode} />;
}

function ValidateEmailCode({ emailCode }: { emailCode: string }) {
  const state = useCompleteSignUpWithEmailPassword(api.auth, { emailCode });
  if (state.status === "loading") return <Card title="Validating email"><p>Checking your link…</p></Card>;
  if (state.status === "complete") return <Card title="Email validated"><p>Your address is verified and you are signed in.</p><a href="/">Open your workspace</a></Card>;
  const message = state.userError.error === "MISSING_SECRET" ? "Open the link in the browser where you signed up."
    : state.userError.error === "INVALID_CHALLENGE" ? "This link expired or was already used."
    : state.userError.error === "INCORRECT_CODE" ? "Open the newest link we sent you."
    : state.userError.error === "EMAIL_TAKEN" ? "This email address is already in use."
    : "Could not validate the address. Try again.";
  return <Card title="Could not validate email"><p role="alert">{message}</p><a href="/">Back to sign in</a></Card>;
}

export function ResetPassword() {
  const emailCode = new URLSearchParams(window.location.search).get("code");
  if (!emailCode) return <Card title="Incomplete link"><p>Use the full reset link from your email.</p><a href="/">Back to sign in</a></Card>;
  return <ResetPasswordCode emailCode={emailCode} />;
}

export function ConfirmEmailChange() {
  const emailCode = new URLSearchParams(window.location.search).get("code");
  if (!emailCode) return <Card title="Incomplete link"><p>Use the full verification link from your new email.</p><a href="/">Back to your workspace</a></Card>;
  return <ConfirmEmailChangeCode emailCode={emailCode} />;
}

function ConfirmEmailChangeCode({ emailCode }: { emailCode: string }) {
  const state = useCompleteChangeEmail(api.auth, { emailCode });
  if (state.status === "loading") return <Card title="Confirming new email"><p>Checking your link…</p></Card>;
  if (state.status === "complete") return <Card title="Email updated"><p>Your new email is now your sign-in address.</p><a href="/">Open your workspace</a></Card>;
  const code = state.userError.error;
  const message = code === "MISSING_SECRET" ? "Open this link in the browser where you requested the change."
    : code === "NOT_LOGGED_IN" ? "Sign in to the account that requested this change, then open the link again."
    : code === "WRONG_USER" ? "This link belongs to another signed-in account."
    : code === "INVALID_CHALLENGE" || code === "INCORRECT_CODE" ? "This link expired or was already used. Request a new one in Settings."
    : "Could not confirm the new email. Request another link in Settings.";
  return <Card title="Could not update email"><p role="alert">{message}</p><a href="/">Back to your workspace</a></Card>;
}

function ResetPasswordCode({ emailCode }: { emailCode: string }) {
  const state = useCompletePasswordRecovery(api.auth, { emailCode });
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  if (state.status === "loading") return <Card title="Checking reset link"><p>Please wait…</p></Card>;
  if (state.status === "complete") return <Card title="Password reset"><p>Your password has been changed and you are signed in.</p><a href="/">Open your workspace</a></Card>;
  if (state.status === "error") {
    const message = state.userError.error === "MISSING_SECRET" ? "Open this link in the browser where you requested it."
      : state.userError.error === "INVALID_CHALLENGE" ? "This link expired or was already used."
      : state.userError.error === "INCORRECT_CODE" ? "Open the newest link we sent you."
      : "Could not verify the link. Try again.";
    return <Card title="Could not reset password"><p role="alert">{message}</p><a href="/">Back to sign in</a></Card>;
  }
  return <Card title="Choose a new password"><p>Your reset link is ready.</p>
    <form onSubmit={async event => {
      event.preventDefault();
      setError("");
      try {
        const result = await state.completePasswordRecovery({ newPassword: password });
        if (result.status === "complete") return;
        switch (result.userError.error) {
          case "INVALID_CHALLENGE": case "INCORRECT_CODE": setError("This link is no longer valid."); break;
          case "PASSWORD_TOO_SHORT": setError(`Use at least ${result.userError.minimumLength} characters.`); break;
          case "PASSWORD_TOO_LONG": setError(`Use at most ${result.userError.maximumLength} characters.`); break;
          case "PASSWORD_HAS_SURROUNDING_WHITESPACE": setError("Password can't start or end with whitespace."); break;
          case "PASSWORD_TOO_COMMON": setError("Choose a less common password."); break;
          case "OTHER_ERROR": setError("Could not reset your password. Try again."); break;
          default: result.userError satisfies never;
        }
      } catch { setError("Could not connect. Try again."); }
    }}>
      <label>New password<input type="password" name="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} required disabled={state.pending} /></label>
      {error && <div className="form-error" role="alert">{error}</div>}
      <button className="button primary full" disabled={state.pending}>{state.pending ? "Resetting…" : "Reset password"}</button>
    </form>
  </Card>;
}
