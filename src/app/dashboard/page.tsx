import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/login/actions";
import { uploadBrokerFile } from "./import-actions";\nimport { processBrokerImport } from "./review-actions";

type DashboardProps = {
  searchParams: Promise<{ uploaded?: string; uploadError?: string; imported?: string; rejected?: string; processError?: string }>;
};

const uploadErrors: Record<string, string> = {
  broker: "Please select a valid broker.",
  file: "Choose a CSV, PDF contract note, or screenshot first.",
  size: "File is larger than 10 MB. Please choose a smaller file.",
  type: "Unsupported file type. Use CSV, PDF, PNG, JPG, or WEBP.",
  storage: "The file could not be uploaded. Please try again.",
  save: "The file uploaded, but its import record could not be saved. Please retry.",
};

const brokerNames: Record<string, string> = {
  groww: "Groww",
  zerodha: "Zerodha",
  upstox: "Upstox",
  angel_one: "Angel One",
  "5paisa": "5paisa",
  dhan: "Dhan",
  other: "Other broker",
};

export default async function DashboardPage({ searchParams }: DashboardProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: orders }, { count: executionCount }, { data: imports }] = await Promise.all([
    supabase.from("orders").select("id,symbol,side,status,quantity,trade_date,segment").order("trade_date", { ascending: false }).limit(8),
    supabase.from("executions").select("*", { count: "exact", head: true }),
    supabase.from("import_jobs").select("id,original_filename,source_type,status,created_at,extracted_data").order("created_at", { ascending: false }).limit(8),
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

      <section className="dash-panel import-panel">
        <div className="panel-heading"><div><span className="panel-kicker">STEP 01 · ADD YOUR ACTIVITY</span><h2>Import broker activity</h2></div><span className="secure-note">Private upload · 10 MB max</span></div>
        <p className="muted">Upload a broker CSV, contract-note PDF, or trade screenshot. Your file stays in your private account storage.</p>
        {params.uploaded === "1" && <p className="success-message" role="status">File uploaded successfully. It is saved as awaiting processing; no trades have been added to your ledger yet.</p>}
        {params.uploadError && <p className="error-message" role="alert">{uploadErrors[params.uploadError] || "Upload failed. Please try again."}</p>}\n        {params.imported === "1" && <p className="success-message">Approved trades have been added to your ledger.</p>}\n        {params.rejected === "1" && <p className="muted">Import rejected. No trades were added.</p>}\n        {params.processError && <p className="error-message">Import processing needs attention: {params.processError}</p>}
        <form action={uploadBrokerFile} className="upload-form">
          <label className="field">Broker
            <select name="broker" required defaultValue="groww">
              <option value="groww">Groww</option><option value="zerodha">Zerodha</option><option value="upstox">Upstox</option><option value="angel_one">Angel One</option><option value="5paisa">5paisa</option><option value="dhan">Dhan</option><option value="other">Other broker</option>
            </select>
          </label>
          <label className="field">Broker file
            <input name="file" type="file" accept=".csv,.pdf,.png,.jpg,.jpeg,.webp,text/csv,application/pdf,image/png,image/jpeg,image/webp" required />
          </label>
          <button className="button button-primary upload-button" type="submit">Upload for review <span>→</span></button>
        </form>
        <p className="upload-footnote">Never upload broker passwords, PINs, or OTPs. Upload only your trade statement or contract note.</p>
      </section>

      <section className="dash-panel">
        <h2>Recent imports</h2>
        {!imports?.length ? <p className="muted">No imports yet. Upload your first broker file above.</p> : (
          <div className="table-scroll"><table className="trade-table"><thead><tr><th>FILE</th><th>BROKER</th><th>TYPE</th><th>STATUS</th><th>UPLOADED</th><th>ACTION</th></tr></thead><tbody>
            {imports.map((item) => {
              const details = item.extracted_data as { broker?: string } | null;
              return <tr key={item.id}><td>{item.original_filename || "Untitled file"}</td><td>{brokerNames[details?.broker || ""] || "—"}</td><td>{item.source_type.replace("_", " ")}</td><td><span className="status-pill">{item.status.replace("_", " ")}</span></td><td>{new Date(item.created_at).toLocaleDateString("en-IN")}</td><td><Link href={`/dashboard/import/${item.id}`}>Open review</Link>{item.status === "uploaded" && item.source_type === "csv" && <form action={processBrokerImport}><input type="hidden" name="importId" value={item.id}/><button className="text-action" type="submit">Analyze CSV</button></form>}</td></tr>;
            })}
          </tbody></table></div>
        )}
      </section>

      <section className="dash-panel">
        <h2>Recent orders</h2>
        {!orders?.length ? <p className="muted">No orders yet. Once an import is parsed and you approve its review, trades will appear here.</p> : (
          <div className="table-scroll"><table className="trade-table"><thead><tr><th>DATE</th><th>SYMBOL</th><th>SEGMENT</th><th>SIDE</th><th>QTY</th><th>STATUS</th></tr></thead><tbody>
            {orders.map((order) => <tr key={order.id}><td>{order.trade_date}</td><td>{order.symbol}</td><td>{order.segment}</td><td>{order.side.toUpperCase()}</td><td>{order.quantity}</td><td>{order.status}</td></tr>)}
          </tbody></table></div>
        )}
      </section>
    </main>
  );
}
