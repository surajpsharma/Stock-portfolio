import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { approveImport, rejectImport } from "../../review-actions";
import ScreenshotOcrReview from "./screenshot-ocr-review";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ processError?: string; unsupported?: string }> };
type Trade = { trade_date:string; symbol:string; side:"buy"|"sell"; quantity:number; price:number; exchange:string|null; segment:string; product_type:string; broker_order_id:string|null; raw_data?:Record<string,string> };

export default async function ImportReviewPage({params,searchParams}:Props) {
  const {id} = await params;
  const query = await searchParams;
  const supabase = await createClient();
  const {data:{user}} = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const {data:job} = await supabase.from("import_jobs").select("id,original_filename,source_type,status,extracted_data,storage_path").eq("id",id).eq("user_id",user.id).single();
  if (!job) notFound();
  const {data:review} = await supabase.from("import_reviews").select("id,proposed_records,review_status,created_at").eq("import_job_id",id).eq("user_id",user.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
  const trades = (review?.proposed_records || []) as Trade[];
  const { data: signedImage } = job.source_type === "screenshot" && !review && job.storage_path
    ? await supabase.storage.from("trade-imports").createSignedUrl(job.storage_path, 300)
    : { data: null };
  const errorMessages:Record<string,string> = {
    "no-trades":"No recognizable trade rows were found. Check the CSV headers and format.",
    download:"Could not read the private uploaded file. Please retry.",
    review:"Could not create the review record. Please retry.",
    account:"Could not create the broker account link.",
    save:"Some records could not be saved. Please contact support before retrying to avoid duplicates.",
    ocr:"No valid priced trades could be saved from the screenshot. Retry OCR with a clearer image.",
  };
  return <main className="dashboard-shell">
    <Link href="/dashboard" className="back-link">← Back to dashboard</Link>
    <section className="dash-panel">
      <span className="panel-kicker">STEP 02 · REVIEW BEFORE IMPORT</span>
      <h1 className="review-title">Import review</h1>
      <p className="muted">{job.original_filename} · {job.status.replace("_"," ")}</p>
      {query.processError && <p className="error-message" role="alert">{errorMessages[query.processError] || "Processing failed."}</p>}
      {query.unsupported && <p className="error-message">Automatic extraction for PDF and image files is not available yet. CSV processing is available first.</p>}
      {!review && job.source_type === "csv" && <div className="review-empty"><p className="muted">This CSV has not been processed yet.</p><form action={async (formData:FormData)=>{"use server"; const {processBrokerImport}=await import("../../review-actions"); await processBrokerImport(formData);}}><input type="hidden" name="importId" value={id}/><button className="button button-primary" type="submit">Analyze CSV and preview trades →</button></form></div>}
      {!review && job.source_type === "screenshot" && signedImage?.signedUrl && <ScreenshotOcrReview importId={id} imageUrl={signedImage.signedUrl} />}
      {!review && job.source_type === "screenshot" && !signedImage?.signedUrl && <p className="error-message">Could not open the private screenshot. Return to dashboard and retry.</p>}
      {!review && job.source_type === "contract_note" && <p className="muted">PDF contract-note OCR is not available yet. Groww screenshots and CSV files are supported first.</p>}
      {review && <>
        <div className="review-stats"><div><strong>{trades.length}</strong><span>Detected trades</span></div><div><strong>{review.review_status}</strong><span>Review status</span></div></div>
        <div className="table-scroll"><table className="trade-table"><thead><tr><th>DATE</th><th>TIME</th><th>SYMBOL</th><th>SIDE</th><th>QTY</th><th>PRICE</th><th>SEGMENT</th></tr></thead><tbody>{trades.map((t,i)=><tr key={i}><td>{t.trade_date}</td><td>{t.raw_data?.order_time || "—"}</td><td>{t.symbol}</td><td>{t.side.toUpperCase()}</td><td>{t.quantity}</td><td>₹{t.price.toLocaleString("en-IN")}</td><td>{t.segment}</td></tr>)}</tbody></table></div>
        {review.review_status === "pending" ? <div className="review-actions"><p className="muted">Verify every row and price. Only approve if the preview matches your broker statement.</p><form action={approveImport}><input type="hidden" name="reviewId" value={review.id}/><button className="button button-primary" type="submit">Approve and add {trades.length} trades</button></form><form action={rejectImport}><input type="hidden" name="reviewId" value={review.id}/><button className="logout" type="submit">Reject import</button></form></div> : <p className="success-message">This review is {review.review_status}.</p>}
      </>}
    </section>
  </main>;
}
