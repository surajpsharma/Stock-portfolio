import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/login/actions";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: orders }, { count: executionCount }] = await Promise.all([
    supabase.from("orders").select("id,symbol,side,status,quantity,trade_date,segment").order("trade_date", { ascending: false }).limit(8),
    supabase.from("executions").select("*", { count: "exact", head: true }),
  ]);

  return (
    <main className="dashboard-shell">
      <header className="dash-head">
        <div><Link className="brand" href="/"><span className="brand-mark">T</span> TradeLedger <span className="brand-ai">AI</span></Link><h1>Your trading dashboard</h1><p className="muted">Signed in as {user.email}</p></div>
        <form action={signOut}><button className="logout" type="submit">Sign out</button></form>
      </header>
      <section className="metric-grid">
        <div className="metric"><span>Orders recorded</span><strong>{orders?.length ?? 0}</strong><small>Latest 8 shown below</small></div>
        <div className="metric"><span>Executions</span><strong>{executionCount ?? 0}</strong><small>Individual fills</small></div>
        <div className="metric"><span>Realized P&amp;L</span><strong>—</strong><small>Will appear after matching fills</small></div>
      </section>
      <section className="dash-panel">
        <h2>Recent orders</h2>
        {!orders?.length ? <p className="muted">No orders yet. Your ledger is ready for its first broker import.</p> : (
          <div className="table-scroll"><table className="trade-table"><thead><tr><th>DATE</th><th>SYMBOL</th><th>SEGMENT</th><th>SIDE</th><th>QTY</th><th>STATUS</th></tr></thead><tbody>
            {orders.map((order) => <tr key={order.id}><td>{order.trade_date}</td><td>{order.symbol}</td><td>{order.segment}</td><td>{order.side.toUpperCase()}</td><td>{order.quantity}</td><td>{order.status}</td></tr>)}
          </tbody></table></div>
        )}
      </section>
      <section className="dash-panel"><h2>Next: import broker activity</h2><p className="muted">Screenshot and contract-note upload with review is the next implementation milestone. No broker passwords or OTPs are required.</p></section>
    </main>
  );
}
