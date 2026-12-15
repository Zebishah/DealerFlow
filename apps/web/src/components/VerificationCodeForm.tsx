import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { api } from "../lib/api";
import { Link } from "../router/Navigation";
import { LoadingButton } from "./LoadingButton";

export function VerificationCodeForm({ email }: { email: string }) {
  const [address, setAddress] = useState(email);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !/^\d{6}$/.test(code)) return;
    setBusy(true); setError("");
    try {
      await api<{ data: { status: "verified" } }>("/auth/verify-email-code", { method: "POST", body: JSON.stringify({ email: address.trim(), code }) });
      setCode(""); setVerified(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to verify your email. Try again.");
    } finally { setBusy(false); }
  }

  if (verified) return <div className="auth-email-help"><CheckCircle2 size={24} aria-hidden="true" /><p role="status">Email verified successfully. Sign in to open your workspace.</p><Link className="auth-primary-link" to="/login">Continue to sign in</Link></div>;
  return <form className="auth-form" onSubmit={submit} aria-busy={busy}>
    {!email && <label>Email address<input type="email" value={address} required disabled={busy} autoComplete="email" onChange={event => setAddress(event.target.value)} /></label>}
    <label>Verification code<input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} disabled={busy} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" style={{letterSpacing:"0.35em",fontVariantNumeric:"tabular-nums",textAlign:"center"}} /></label>
    <small>Codes expire in 10 minutes. Use the newest code from your inbox.</small>
    {error && <p className="auth-email-error" role="alert">{error}</p>}
    <LoadingButton className="submit-button" type="submit" loading={busy} disabled={code.length !== 6} loadingLabel="Verifying code…">Verify email</LoadingButton>
  </form>;
}
