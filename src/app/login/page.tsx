import Link from "next/link";
import { signIn, signUp } from "./actions";

type Props = { searchParams: Promise<{ error?: string; message?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const message = params.message === "check-email"
    ? "Account request received. Check your inbox and spam folder for the confirmation email before signing in."
    : "";
  const errors: Record<string, string> = {
    invalid: "Email or password is incorrect. Check the email and the password you used when you first created the account.",
    unconfirmed: "Your email address is not confirmed yet. Open the latest TradeLedger confirmation email, then try signing in again.",
    "rate-limit": "Too many attempts or emails were requested. Please wait before trying again. Do not keep pressing the button.",
    exists: "An account may already exist with this email. Use Sign in, or reset its password instead of creating another account.",
    "weak-password": "Use a password with at least 8 characters.",
    missing: "Enter both your email address and password.",
    signup: "Supabase could not create the account. Please check the email and try again later."
  };
  const error = params.error ? errors[params.error] || "" : "";

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/"><span className="brand-mark">T</span> TradeLedger <span className="brand-ai">AI</span></Link>
        <h1>Welcome to your ledger.</h1>
        <p>Sign in or create an account to keep your trading records private and in one place.</p>
        {message && <p role="status">{message}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <form action={signIn}>
          <h2>Sign in</h2>
          <label className="field">Email address<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>
          <label className="field">Password<input name="password" type="password" autoComplete="current-password" required minLength={8} placeholder="At least 8 characters" /></label>
          <button className="button button-primary auth-submit" type="submit">Sign in <span>→</span></button>
        </form>
        <div className="auth-divider" />
        <form action={signUp}>
          <h2>Create account</h2>
          <label className="field">Email address<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>
          <label className="field">Password<input name="password" type="password" autoComplete="new-password" required minLength={8} placeholder="At least 8 characters" /></label>
          <button className="button auth-submit" style={{background:"#202b35",color:"#edf2f7",border:"1px solid #354351"}} type="submit">Create account <span>→</span></button>
        </form>
        <p className="auth-switch"><Link href="/">← Back to home</Link></p>
      </section>
    </main>
  );
}
