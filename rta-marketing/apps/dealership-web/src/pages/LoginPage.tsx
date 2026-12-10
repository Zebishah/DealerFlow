import { LoadingButton } from "../components/LoadingButton";
import {
  AlertCircle,
  ArrowRight,
  Car as CarFront,
  Eye,
  EyeOff,
  ShieldCheck,
} from "lucide-react";
import { AuthStory } from "../components/AuthPageLayout";
import { useEffect, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../auth/AuthContext";
import type { UserRole } from "../types/domain";
import { ApiError, api } from "../lib/api";
import { Link, Redirect, useNavigation } from "../router/Navigation";

function loginReturnPath(): string {
  const requested = new URLSearchParams(window.location.search).get("next");
  return requested?.startsWith("/") && !requested.startsWith("//") && !requested.includes("\\")
    ? requested
    : "/app/overview";
}

export function LoginPage() {
  const { user, login, demoLogin } = useAuth();
  const { navigate } = useNavigation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!submitting) return;
    const timer = window.setTimeout(() => setSlow(true), 3000);
    return () => window.clearTimeout(timer);
  }, [submitting]);
  if (user) return <Redirect to={loginReturnPath()} />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSlow(false);
    setSubmitting(true);
    setErrorMessage("");
    try {
      await login(email, password);
      navigate(loginReturnPath(), { replace: true });
      toast.success("Signed in successfully. Welcome back!", { id: "auth-sign-in" });
    } catch (error) {
      if (error instanceof ApiError && error.code === "EMAIL_VERIFICATION_REQUIRED") {
        // Correct credentials were accepted, but the address is not verified.
        try {
          await api("/auth/resend-verification", { method: "POST", body: JSON.stringify({ email: email.trim() }) });
          navigate(`/verify-email?email=${encodeURIComponent(email.trim())}`, { replace: true });
        } catch {
          navigate(`/resend-verification?email=${encodeURIComponent(email.trim())}`, { replace: true });
        }
        return;
      }
      const message = error instanceof ApiError && error.code === "INVALID_CREDENTIALS"
        ? "Incorrect email or password. Please try again."
        : error instanceof Error && error.message.trim()
          ? error.message : "Unable to sign in. Please try again.";
      setErrorMessage(message);
      toast.error(message, { id: "auth-sign-in-error" });
    } finally {
      setSubmitting(false);
    }
  }

  async function enterDemo() {
    await enterRoleDemo("recruiter");
  }

  async function enterRoleDemo(role: "recruiter" | "employee" | "virtual_assistant") {
    if (submitting) return;
    setErrorMessage("");
    setSlow(false);
    setSubmitting(true);
    try {
      await demoLogin(role);
      navigate(loginReturnPath(), { replace: true });
      toast.success(`${roleLabel(role)} preview opened`);
    } catch (error) {
      const message = error instanceof Error && error.message.trim() ? error.message : "Demo access is unavailable. Please try again.";
      setErrorMessage(message);
      toast.error(message, { id: "auth-demo-error" });
    } finally {
      setSubmitting(false);
    }
  }

  function roleLabel(role: UserRole): string {
    return role === "virtual_assistant" ? "Virtual assistant" : role === "employee" ? "Employee" : "Recruiter";
  }

  return (
    <main className="login-page">
      <AuthStory />
      <section className="login-panel">
        <div className="login-form-wrap">
          <span className="mobile-brand">
            <CarFront />
            Dealer Flow Operations
          </span>
          <div>
            <span className="eyebrow">WELCOME BACK</span>
            <h2>Sign in to your workspace</h2>
            <p>Manage dealership leads, sales, and vehicle research in Dealer Flow.</p>
          </div>
          <form onSubmit={submit} aria-busy={submitting}>
            <label>
              Email address
              <input
                disabled={submitting}
                type="email"
                autoComplete="email"
                placeholder="you@dealership.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Password
              <div className="password-field">
                <input
                  disabled={submitting}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  disabled={submitting}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </label>
            {errorMessage && <div className="login-error-notice" role="alert"><AlertCircle size={19} aria-hidden="true" /><div><strong>Unable to sign in</strong><p>{errorMessage}</p></div></div>}
            {submitting && slow && <p className="login-wait-notice" role="status">The service may be waking up. Your request is still in progress.</p>}
            <LoadingButton className="submit-button" loading={submitting} loadingLabel="Signing in…" type="submit">
              Sign in securely <ArrowRight size={18} />
            </LoadingButton>
          </form>
          <div className="auth-form-links">
            <span>
              New to Dealer Flow? <Link to="/signup">Create account</Link>
            </span>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
          <section className="recruiter-demo-card">
            <div>
              <ShieldCheck size={18} />
              <span>
                <strong>Take Dealer Flow for a test drive</strong>
                <small>
                  Recruiters and evaluators: explore the product with safe, seeded demo data.
                </small>
              </span>
            </div>
            <div className="role-preview-actions">
              <button type="button" onClick={() => void enterDemo()} disabled={submitting}>
                Recruiter preview <ArrowRight size={14} />
              </button>
              <button type="button" onClick={() => void enterRoleDemo("employee")} disabled={submitting}>
                Employee preview <ArrowRight size={14} />
              </button>
              <button type="button" onClick={() => void enterRoleDemo("virtual_assistant")} disabled={submitting}>
                Virtual assistant preview <ArrowRight size={14} />
              </button>
            </div>
            <Link className="request-access-link" to="/request-access">
              <span>Need broader access?</span> Request full access{" "}
              <ArrowRight size={13} />
            </Link>
          </section>
        </div>
      </section>
    </main>
  );
}
