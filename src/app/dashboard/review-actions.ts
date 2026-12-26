"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type TradeRow = {
  trade_date: string;
  symbol: string;
  side: "buy" | "sell";
  quantity: number;
  price: number;
  exchange: string | null;
  segment: "equity" | "futures" | "options" | "currency" | "commodity" | "other";
  product_type: "intraday" | "delivery" | "carry_forward" | "unknown";
  broker_order_id: string | null;
  raw_data: Record<string, string>;
};

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (c === "," && !quoted) { row.push(cell.trim()); cell = ""; }
    else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim()); cell = "";
      if (row.some(v => v !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell.trim());
  if (row.some(v => v !== "")) rows.push(row);
  return rows;
}

function key(s: string) { return s.toLowerCase().replace(/[^a-z0-9]/g, ""); }
function pick(record: Record<string,string>, candidates: string[]): string {
  const entries = Object.entries(record);
  for (const candidate of candidates) {
    const found = entries.find(([k,v]) => key(k) === candidate && v.trim() !== "");
    if (found) return found[1].trim();
  }
  return "";
}
function parseDate(value: string): string | null {
  const v = value.trim();
  let m = v.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2,"0")}-${m[3].padStart(2,"0")}`;
  m = v.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`;
  return null;
}
function number(value: string): number {
  return Number(value.replace(/[,₹\s]/g, ""));
}
function classifySegment(value: string): TradeRow["segment"] {
  const v = value.toLowerCase();
  if (v.includes("option") || v.includes("fo") || v.includes("nfo")) return "options";
  if (v.includes("future")) return "futures";
  if (v.includes("currency")) return "currency";
  if (v.includes("commodity") || v.includes("mcx")) return "commodity";
  if (v.includes("equity") || v.includes("cash") || v.includes("nse") || v.includes("bse")) return "equity";
  return "other";
}
function extractTrades(csv: string): TradeRow[] {
  const rows = parseCsv(csv.replace(/^\uFEFF/, ""));
  if (rows.length < 2) return [];
  const headerIndex = rows.findIndex(r => r.some(c => ["symbol","tradingsymbol","stockname","scripname","instrument"].includes(key(c))) &&
    r.some(c => ["quantity","qty","tradedquantity","filledqty"].includes(key(c))));
  if (headerIndex < 0) return [];
  const headers = rows[headerIndex];
  return rows.slice(headerIndex + 1).map(values => {
    const raw = Object.fromEntries(headers.map((h,i) => [h, values[i] || ""]));
    const symbol = pick(raw, ["symbol","tradingsymbol","stockname","scripname","instrument","tradingsymbolname"]);
    const sideRaw = pick(raw, ["side","transactiontype","tradetype","buysell","action","type"]).toLowerCase();
    const quantity = Math.abs(number(pick(raw, ["quantity","qty","tradedquantity","filledqty","tradequantity"])));
    const price = number(pick(raw, ["price","tradeprice","averageprice","avgprice","executionprice","rate"]));
    const tradeDate = parseDate(pick(raw, ["tradedate","date","executiondate","orderdate","timestamp"]));
    if (!symbol || !tradeDate || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price < 0) return null;
    if (!["buy","sell","b","s"].includes(sideRaw)) return null;
    const segmentText = pick(raw, ["segment","product","market","exchange"]);
    const productText = pick(raw, ["producttype","product","orderproduct"]).toLowerCase();
    return {
      trade_date: tradeDate,
      symbol: symbol.toUpperCase(),
      side: sideRaw === "sell" || sideRaw === "s" ? "sell" : "buy",
      quantity, price,
      exchange: pick(raw, ["exchange"]) || null,
      segment: classifySegment(segmentText),
      product_type: productText.includes("intraday") || productText === "mis" ? "intraday" : productText.includes("delivery") || productText === "cnc" ? "delivery" : "unknown",
      broker_order_id: pick(raw, ["orderid","brokerorderid","order_id"]) || null,
      raw_data: raw,
    } satisfies TradeRow;
  }).filter((r) => r !== null) as TradeRow[];
}

export async function processBrokerImport(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const importId = String(formData.get("importId") || "");
  const { data: job } = await supabase.from("import_jobs").select("id,storage_path,source_type,status").eq("id", importId).eq("user_id", user.id).single();
  if (!job || !job.storage_path) redirect("/dashboard?processError=missing");
  if (job.source_type !== "csv") redirect(`/dashboard/import/${importId}?unsupported=1`);
  const { data: file, error: downloadError } = await supabase.storage.from("trade-imports").download(job.storage_path);
  if (downloadError || !file) redirect("/dashboard?processError=download");
  const csv = await file.text();
  const trades = extractTrades(csv);
  if (!trades.length) redirect(`/dashboard/import/${importId}?processError=no-trades`);
  const { error: reviewError } = await supabase.from("import_reviews").insert({
    user_id: user.id, import_job_id: importId, proposed_records: trades, review_status: "pending",
  });
  if (reviewError) redirect(`/dashboard/import/${importId}?processError=review`);
  await supabase.from("import_jobs").update({ status: "needs_review", processed_at: new Date().toISOString() }).eq("id", importId).eq("user_id", user.id);
  redirect(`/dashboard/import/${importId}`);
}

export async function approveImport(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const reviewId = String(formData.get("reviewId") || "");
  const { data: review } = await supabase.from("import_reviews").select("id,import_job_id,proposed_records,review_status").eq("id", reviewId).eq("user_id", user.id).single();
  if (!review || review.review_status !== "pending") redirect("/dashboard");
  const { data: job } = await supabase.from("import_jobs").select("id,extracted_data").eq("id", review.import_job_id).eq("user_id", user.id).single();
  const broker = (job?.extracted_data as {broker?:string} | null)?.broker || "other";
  const { data: account } = await supabase.from("broker_accounts").select("id").eq("user_id", user.id).eq("broker", broker).limit(1).maybeSingle();
  let accountId = account?.id;
  if (!accountId) {
    const { data: created } = await supabase.from("broker_accounts").insert({user_id:user.id,broker}).select("id").single();
    accountId = created?.id;
  }
  if (!accountId) redirect("/dashboard?processError=account");
  const trades = review.proposed_records as TradeRow[];
  for (const trade of trades) {
    const timeText = trade.raw_data?.order_time || "";
    const timeMatch = timeText.match(/(\\d{1,2}):(\\d{2})\\s*(AM|PM)/i);
    let executionIso = new Date(trade.trade_date + "T12:00:00+05:30").toISOString();
    if (timeMatch) {
      let hours = Number(timeMatch[1]) % 12;
      if (timeMatch[3].toUpperCase() === "PM") hours += 12;
      executionIso = new Date(`${trade.trade_date}T${String(hours).padStart(2,"0")}:${timeMatch[2]}:00+05:30`).toISOString();
    }
    const { data: order, error: orderError } = await supabase.from("orders").insert({
      user_id:user.id, broker_account_id:accountId, import_job_id:review.import_job_id,
      broker_order_id:trade.broker_order_id, exchange:trade.exchange, symbol:trade.symbol,
      segment:trade.segment, product_type:trade.product_type, side:trade.side, status:"filled",
      quantity:trade.quantity, order_price:trade.price, order_time:executionIso,
      trade_date:trade.trade_date, raw_data:trade.raw_data,
    }).select("id").single();
    if (orderError || !order) redirect(`/dashboard/import/${review.import_job_id}?processError=save`);
    const { error: executionError } = await supabase.from("executions").insert({
      user_id:user.id, order_id:order.id, symbol:trade.symbol, exchange:trade.exchange,
      segment:trade.segment, side:trade.side, quantity:trade.quantity, price:trade.price,
      executed_at:executionIso, trade_date:trade.trade_date, raw_data:trade.raw_data,
    });
    if (executionError) redirect(`/dashboard/import/${review.import_job_id}?processError=save`);
  }
  await supabase.from("import_reviews").update({review_status:"approved",reviewed_at:new Date().toISOString()}).eq("id",reviewId).eq("user_id",user.id);
  await supabase.from("import_jobs").update({status:"completed"}).eq("id",review.import_job_id).eq("user_id",user.id);
  redirect("/dashboard?imported=1");
}

export async function rejectImport(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const reviewId = String(formData.get("reviewId") || "");
  const { data: review } = await supabase.from("import_reviews").select("id,import_job_id").eq("id",reviewId).eq("user_id",user.id).single();
  if (!review) redirect("/dashboard");
  await supabase.from("import_reviews").update({review_status:"rejected",reviewed_at:new Date().toISOString()}).eq("id",reviewId).eq("user_id",user.id);
  await supabase.from("import_jobs").update({status:"failed",error_message:"Rejected by user during review"}).eq("id",review.import_job_id).eq("user_id",user.id);
  redirect("/dashboard?rejected=1");
}
