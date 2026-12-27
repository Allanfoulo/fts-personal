import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password";
import { api } from "../convex/_generated/api";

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
  return <section className="panel settings-section cloud-password">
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
  </section>;
}
