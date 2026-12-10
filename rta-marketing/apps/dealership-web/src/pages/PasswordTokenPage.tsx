import { PasswordInput } from "../components/PasswordInput";
import { LoadingButton } from "../components/LoadingButton";
import { AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "../lib/api";
import { Link } from "../router/Navigation";
import { AuthBrand } from "../components/AuthBrand";
import { AuthPageLayout } from "../components/AuthPageLayout";

export function PasswordTokenPage({ mode }: { mode: "reset" | "setup" }) {
  const [token] = useState(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1)).get("token");
    const legacyQuery = new URLSearchParams(window.location.search).get("token");
    return fragment ?? legacyQuery ?? "";
  });
  // Scrub sensitive reset or invitation tokens from the address bar before submission.
  // This also supports older email links which placed the token in a query parameter.
  useEffect(() => {
    if (token) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [token]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [done, setDone] = useState(false);
  const [invalid, setInvalid] = useState(!token);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setErrorMessage("");
    if (password !== confirmPassword) { setErrorMessage("Passwords do not match. Please check both fields."); return; }
    setSubmitting(true);
    try {
      await api(`/auth/${mode === "reset" ? "reset-password" : "setup-access"}`, { method: "POST", body: JSON.stringify({ token, password, confirmPassword }) });
      setPassword("");
      setConfirmPassword("");
      setDone(true);
    } catch (error) {
      setInvalid(error instanceof ApiError && (error.code === "INVALID_RESET_TOKEN" || error.code === "INVALID_ACCESS_INVITE"));
      setErrorMessage(error instanceof Error ? error.message : "Unable to save your password. Please try again.");
    } finally { setSubmitting(false); }
  }
  if (invalid) return <AuthPageLayout><section className="auth-state" role="alert"><AuthBrand /><AlertCircle className="auth-state-icon auth-state-icon--error" size={40} /><span className="eyebrow">LINK UNAVAILABLE</span><h1>This link is invalid.</h1><p>Request a new link or return to sign in.</p><Link className="auth-primary-link" to={mode === "reset" ? "/forgot-password" : "/login"}>Continue <ArrowRight size={16} /></Link></section></AuthPageLayout>;
  if (done) return <AuthPageLayout><section className="auth-state" role="status"><AuthBrand /><CheckCircle2 className="auth-state-icon" size={40} /><span className="eyebrow">SECURE ACCESS READY</span><h1>{mode === "reset" ? "Password reset." : "Access setup complete."}</h1><p>{mode === "reset" ? "Your password has been changed and previous sessions were signed out." : "Your account is verified and ready for scoped evaluation access."}</p><Link className="auth-primary-link" to="/login">Continue to sign in <ArrowRight size={16} /></Link></section></AuthPageLayout>;
  return <AuthPageLayout><AuthBrand /><div className="auth-card-heading"><span className="eyebrow">{mode === "reset" ? "ACCOUNT RECOVERY" : "ACCESS INVITATION"}</span><h1>{mode === "reset" ? "Choose a new password." : "Set your Dealer Flow password."}</h1><p>{mode === "reset" ? "Choose a new password for your Dealer Flow account." : "Create your private password to activate your approved evaluation access."}</p></div><form className="auth-form" onSubmit={submit} aria-busy={submitting}><label>New password<PasswordInput autoComplete="new-password" required minLength={14} maxLength={200} value={password} onChange={(event) => setPassword(event.target.value)} /><small>Use at least 14 characters.</small></label><label>Confirm password<PasswordInput autoComplete="new-password" required minLength={14} maxLength={200} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>{errorMessage && <p className="auth-email-error" role="alert">{errorMessage}</p>}<LoadingButton className="submit-button" type="submit" loading={submitting} loadingLabel="Saving password…">Save password <ArrowRight size={17} /></LoadingButton></form><Link className="auth-back-link" to="/login">Back to sign in</Link></AuthPageLayout>;
}

export function ResetPasswordPage() { return <PasswordTokenPage mode="reset" />; }
export function SetupAccessPage() { return <PasswordTokenPage mode="setup" />; }
