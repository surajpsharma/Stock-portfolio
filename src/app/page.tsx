import Link from "next/link";

const features = [
  ["One trading ledger", "Bring equity, intraday, futures and options activity into one journal."],
  ["Screenshot-assisted imports", "Upload broker screenshots and review extracted trades before saving."],
  ["Numbers you can trust", "Deterministic calculations, execution-level records and transparent estimated charges."],
];

export default function Home() {
  return (
    <main className="landing">
      <nav className="nav wrap">
        <Link className="brand" href="/"> <span className="brand-mark">T</span> TradeLedger <span className="brand-ai">AI</span></Link>
        <Link className="nav-link" href="/login">Sign in <span aria-hidden>↗</span></Link>
      </nav>
      <section className="hero wrap">
        <div className="eyebrow"><span className="live-dot" /> YOUR TRADING, FINALLY IN FOCUS</div>
        <h1>Every trade.<br /><span>One clear picture.</span></h1>
        <p className="hero-copy">A smarter trading journal for Indian markets. Track executions, understand your P&amp;L and learn from every trade — without losing sight of the details.</p>
        <div className="hero-actions">
          <Link className="button button-primary" href="/login">Open your ledger <span>→</span></Link>
          <span className="quiet-note">Private by design · Built for Indian markets</span>
        </div>
        <div className="preview">
          <div className="preview-top"><div><span className="preview-label">PORTFOLIO OVERVIEW</span><h2>Your trading dashboard</h2></div><span className="period">ALL ACTIVITY⌄</span></div>
          <div className="metric-grid">
            <div className="metric"><span>Total realized P&amp;L</span><strong>₹ —</strong><small>Waiting for your first import</small></div>
            <div className="metric"><span>Trades recorded</span><strong>—</strong><small>Orders and executions</small></div>
            <div className="metric"><span>Trading segments</span><strong>All</strong><small>Equity · F&amp;O · More</small></div>
          </div>
          <div className="preview-bottom"><span className="chart-line" aria-hidden>⌁ ⌁ ⌁ ⌁ ⌁ ⌁ ⌁ ⌁ ⌁</span><span>Import your broker activity to get started</span></div>
        </div>
      </section>
      <section className="features wrap">
        {features.map(([title, body], i) => <article className="feature" key={title}><span className="feature-num">0{i + 1}</span><h3>{title}</h3><p>{body}</p></article>)}
      </section>
      <footer className="footer wrap"><span>TRADELEDGER AI</span><span>Records first. Insights second. No guesswork.</span></footer>
    </main>
  );
}
