import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password";
import { useStartChangeEmail } from "@convex-dev/auth/methods/email-password/react";
import { api } from "../convex/_generated/api";

function SignInDetails({ method, identifier }: { method: "username" | "email"; identifier: string }) {
  const changeUsername = useMutation(api.account.changeUsername);
  const emailChange = useStartChangeEmail(api.auth);
  const [newUsername, setNewUsername] = useState(identifier);
  const [newEmail, setNewEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  const busy = pending || emailChange.pending;

  return <section className="panel settings-section cloud-password">
    <h2>Sign-in details</h2>
    <p className="credential-current">{method === "email" ? "Current email" : "Current username"}<strong>{identifier}</strong></p>
    <form onSubmit={async event => {
      event.preventDefault();
      setStatus("");
      setPending(true);
      try {
        if (method === "email") {
          const result = await emailChange.startChangeEmail({ newEmail: newEmail.trim(), currentPassword });
          if (result.success) {
            setCurrentPassword("");
            setStatus(`Verification link sent to ${newEmail.trim()}. Open it in this browser while signed in.`);
          } else {
            switch (result.userError.error) {
              case "INVALID_EMAIL": setStatus("Enter a valid email address."); break;
              case "EMAIL_TAKEN": setStatus("That email is already in use."); break;
              case "INVALID_CREDENTIALS": setStatus("Incorrect current password."); break;
              case "RATE_LIMITED": setStatus(`Too many attempts. Try again in ${Math.ceil(result.userError.retryAfterMs / 1000)} seconds.`); break;
              case "NOT_LOGGED_IN": setStatus("Your session ended. Sign in again."); break;
              default: setStatus("Could not send a verification link. Try again.");
            }
          }
        } else {
          const result = await changeUsername({ newUsername: newUsername.trim(), currentPassword });
          if (result.success) {
            setCurrentPassword("");
            setNewUsername(result.username);
            setStatus("Username updated. Use it the next time you sign in.");
          } else {
            switch (result.error) {
              case "USERNAME_TAKEN": setStatus("That username is already in use."); break;
              case "INVALID_USERNAME": setStatus("Choose a username without surrounding spaces or control characters."); break;
              case "INVALID_CREDENTIALS": setStatus("Incorrect current password."); break;
              case "RATE_LIMITED": setStatus(`Too many attempts. Try again in ${Math.ceil((result.retryAfterMs ?? 0) / 1000)} seconds.`); break;
              case "NOT_LOGGED_IN": setStatus("Your session ended. Sign in again."); break;
              default: setStatus("This account does not use a username.");
            }
          }
        }
      } catch {
        setStatus("Could not update sign-in details. Check your connection and try again.");
      } finally {
        setPending(false);
      }
    }}>
      {method === "email"
        ? <label>New email<input type="email" name="new-email" autoComplete="email" value={newEmail} onChange={event => setNewEmail(event.target.value)} required disabled={busy} /></label>
        : <label>New username<input name="new-username" autoComplete="username" value={newUsername} onChange={event => setNewUsername(event.target.value)} maxLength={100} required disabled={busy} /></label>}
      <label>Current password<input type="password" name="confirm-password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} required disabled={busy} /></label>
      {status && <p role="status" className="settings-copy">{status}</p>}
      <button className="button secondary full" disabled={busy}>{busy ? "Please wait…" : method === "email" ? "Send verification link" : "Change username"}</button>
    </form>
  </section>;
}

function passwordError(error: { error: string; retryAfterMs?: number; minimumLength?: number; maximumLength?: number }): string {
  switch (error.error) {
    case "INVALID_CREDENTIALS": return "Incorrect current password.";
    case "RATE_LIMITED": return `Too many attempts. Try again in ${Math.ceil((error.retryAfterMs ?? 0) / 1000)} seconds.`;
    case "PASSWORD_TOO_SHORT": return `Use at least ${error.minimumLength} characters for the new password.`;
    case "PASSWORD_TOO_LONG": return `Use at most ${error.maximumLength} characters for the new password.`;
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE": return "The new password can't start or end with whitespace.";
    case "PASSWORD_TOO_COMMON": return "Choose a less common password.";
    case "NOT_LOGGED_IN": return "Your session ended. Sign in again.";
    default: return "Could not change your password.";
  }
}

export default function PasswordSettings() {
  const user = useQuery(api.currentUser.loggedInUser);
  const changePassword = useMutation(api.auth.changePassword);
  const changeEmailPassword = useMutation(api.auth.changeEmailPassword);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [signOutOtherSessions, setSignOutOtherSessions] = useState(false);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");

  if (!user) return null;
  return <><SignInDetails method={user.method} identifier={user.identifier} /><section className="panel settings-section cloud-password">
    <h2>Account security</h2>
    <p className="settings-copy">Change your password for this Convex account.</p>
    <form onSubmit={async (event) => {
      event.preventDefault();
      setStatus("");
      setPending(true);
      try {
        const result = user.method === "email"
          ? await changeEmailPassword({ currentPassword, newPassword, signOutOtherSessions })
          : await changePassword({ currentPassword, newPassword, signOutOtherSessions });
        if (result.success) {
          setCurrentPassword("");
          setNewPassword("");
          setStatus("Password changed.");
        } else {
          setStatus(passwordError(result.userError));
        }
      } catch {
        setStatus("Could not change your password. Try again.");
      } finally {
        setPending(false);
      }
    }}>
      <input name="username" autoComplete="username" value={user.identifier} readOnly hidden />
      <label>Current password<input name="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} required disabled={pending} /></label>
      <label>New password<input name="new-password" type="password" autoComplete="new-password" minLength={DEFAULT_MIN_PASSWORD_LENGTH} value={newPassword} onChange={event => setNewPassword(event.target.value)} required disabled={pending} /></label>
      <label className="cloud-checkbox"><input type="checkbox" checked={signOutOtherSessions} onChange={event => setSignOutOtherSessions(event.target.checked)} disabled={pending} />Sign out on other devices</label>
      {status && <p role="status" className="settings-copy">{status}</p>}
      <button className="button secondary full" disabled={pending}>{pending ? "Changing password…" : "Change password"}</button>
    </form>
  </section></>;
}
