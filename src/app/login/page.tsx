import Link from "next/link";
import { signIn, signUp } from "./actions";

type Props = { searchParams: Promise<{ error?: string; message?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const message = params.message === "check-email" ? "Check your email to confirm your account, then sign in." : "";
  const error = params.error === "invalid" ? "Email or password is incorrect."
    : params.error === "weak-password" ? "Use a password with at least 8 characters."
    : params.error === "signup" ? "Could not create your account. Check the details and try again." : "";

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="brand" href="/"><span className="brand-mark">T</span> TradeLedger <span className="brand-ai">AI</span></Link>
        <h1>Welcome to your ledger.</h1>
        <p>Sign in or create an account to keep your trading records private and in one place.</p>
        {message && <p>{message}</p>}
        {error && <p className="error">{error}</p>}
        <form action={signIn}>
          <label className="field">Email address<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>
          <label className="field">Password<input name="password" type="password" autoComplete="current-password" required minLength={8} placeholder="At least 8 characters" /></label>
          <button className="button button-primary auth-submit" type="submit">Sign in <span>→</span></button>
        </form>
        <form action={signUp}>
          <input type="hidden" name="email" value="" />
          <input type="hidden" name="password" value="" />
        </form>
        <p className="auth-switch">New here? Create an account using the same form after entering your details and selecting <a href="#signup" onClick={undefined}>Sign up</a>.</p>
      </section>
    </main>
  );
}
