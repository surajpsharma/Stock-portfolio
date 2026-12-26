"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type ScreenshotTrade = {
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

export async function saveScreenshotReview(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const importId = String(formData.get("importId") || "");
  const tradeDate = String(formData.get("tradeDate") || "");
  let parsed: unknown;
  try { parsed = JSON.parse(String(formData.get("trades") || "[]")); } catch { redirect(`/dashboard/import/${importId}?processError=ocr`); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tradeDate) || !Array.isArray(parsed) || parsed.length < 1 || parsed.length > 100) {
    redirect(`/dashboard/import/${importId}?processError=ocr`);
  }

  const { data: job } = await supabase.from("import_jobs")
    .select("id,source_type,status,extracted_data")
    .eq("id", importId).eq("user_id", user.id).single();
  if (!job || job.source_type !== "screenshot" || job.status === "completed") redirect("/dashboard");

  const { data: existingReview } = await supabase.from("import_reviews").select("id").eq("import_job_id", importId).eq("user_id", user.id).eq("review_status", "pending").limit(1).maybeSingle();
  if (existingReview) redirect(`/dashboard/import/${importId}`);

  const trades: ScreenshotTrade[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const symbol = String(row.symbol || "").trim().slice(0, 120);
    const side = row.side === "sell" ? "sell" : row.side === "buy" ? "buy" : null;
    const quantity = Number(row.quantity);
    const price = Number(row.price);
    if (!symbol || !side || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0) continue;
    trades.push({
      trade_date: tradeDate, symbol, side, quantity, price,
      exchange: null,
      segment: /call|put|\bce\b|\bpe\b/i.test(symbol) ? "options" : "other",
      product_type: "unknown", broker_order_id: null,
      raw_data: { source: "groww_screenshot_ocr", order_time: String(row.order_time || ""), ocr_text: String(row.ocr_text || "").slice(0, 1000) },
    });
  }
  if (!trades.length) redirect(`/dashboard/import/${importId}?processError=ocr`);

  const { error } = await supabase.from("import_reviews").insert({
    user_id: user.id, import_job_id: importId, proposed_records: trades, review_status: "pending",
  });
  if (error) redirect(`/dashboard/import/${importId}?processError=review`);
  await supabase.from("import_jobs").update({ status: "needs_review", processed_at: new Date().toISOString() })
    .eq("id", importId).eq("user_id", user.id);
  redirect(`/dashboard/import/${importId}`);
}
