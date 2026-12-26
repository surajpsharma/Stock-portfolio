"use client";

import { useState } from "react";
import { createWorker } from "tesseract.js";
import { saveScreenshotReview } from "../../screenshot-actions";

type ParsedTrade = { order_time: string; symbol: string; side: "buy" | "sell"; quantity: number; price: number; ocr_text: string };

function extractGrowwOrders(text: string) {
  const matches = [...text.matchAll(/\b(\d{1,2}:\d{2}\s*(?:AM|PM))\b/gi)];
  const found: ParsedTrade[] = [];
  let skipped = 0;
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index ?? 0;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
    const block = text.slice(start, end);
    const sideMatch = block.match(/\b(BUY|SELL)\b/i);
    const symbolLine = block.split(/\r?\n/).map(v => v.trim()).find(v => /\b(call|put|CE|PE)\b/i.test(v) && !/delivery/i.test(v));
    const qtyPrice = block.match(/(\d{1,6})\s*(?:At|@)\s*(?:₹|Rs\.?|INR)?\s*([\d,]+(?:\.\d{1,2})?)/i);
    if (!sideMatch || !symbolLine || !qtyPrice) { skipped++; continue; }
    const symbol = symbolLine.replace(/\s+/g, " ").replace(/[^a-z0-9 .&_-]/gi, "").trim();
    const quantity = Number(qtyPrice[1].replace(/,/g, ""));
    const price = Number(qtyPrice[2].replace(/,/g, ""));
    if (!symbol || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price) || price <= 0) { skipped++; continue; }
    found.push({ order_time: matches[i][1].replace(/\s+/g, " ").toUpperCase(), symbol, side: sideMatch[1].toLowerCase() as "buy" | "sell", quantity, price, ocr_text: block.slice(0, 1000) });
  }
  return { trades: found, skipped };
}

export default function ScreenshotOcrReview({ importId, imageUrl }: { importId: string; imageUrl: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [tradeDate, setTradeDate] = useState("");
  const [trades, setTrades] = useState<ParsedTrade[]>([]);
  const [skipped, setSkipped] = useState(0);

  async function analyze() {
    setBusy(true);
    setMessage("Loading OCR engine…");
    try {
      const worker = await createWorker("eng");
      try {
        setMessage("Reading your Groww screenshot…");
        const result = await worker.recognize(imageUrl);
        const parsed = extractGrowwOrders(result.data.text);
        setTrades(parsed.trades);
        setSkipped(parsed.skipped);
        setMessage(parsed.trades.length ? `Detected ${parsed.trades.length} priced order(s). Check every value before saving for review.` : "No complete priced orders were detected. Try a clearer screenshot showing order time, BUY/SELL, quantity and execution price.");
      } finally {
        await worker.terminate();
      }
    } catch {
      setMessage("OCR could not read this image. Please retry with a clear, uncropped screenshot.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="review-empty">
    <p className="muted">Run browser-based OCR on this private Groww screenshot. OCR is a suggestion only; verify all rows before approving.</p>
    <button className="button button-primary" type="button" disabled={busy} onClick={analyze}>{busy ? "Reading screenshot…" : "Read screenshot with OCR →"}</button>
    {message && <p className="muted" role="status">{message}</p>}
    {skipped > 0 && <p className="muted">{skipped} row(s) were skipped because a side, symbol, quantity or numeric price could not be read. Market-price orders need manual price entry and are not imported automatically.</p>}
    {trades.length > 0 && <>
      <label className="field">Trade date (required; choose the date shown in your broker records)
        <input type="date" value={tradeDate} onChange={e => setTradeDate(e.target.value)} required />
      </label>
      <div className="table-scroll"><table className="trade-table"><thead><tr><th>TIME</th><th>INSTRUMENT</th><th>SIDE</th><th>QTY</th><th>PRICE</th></tr></thead><tbody>
        {trades.map((t,i)=><tr key={i}><td>{t.order_time}</td><td>{t.symbol}</td><td>{t.side.toUpperCase()}</td><td>{t.quantity}</td><td>₹{t.price.toLocaleString("en-IN")}</td></tr>)}
      </tbody></table></div>
      <form action={saveScreenshotReview} className="review-actions">
        <input type="hidden" name="importId" value={importId} />
        <input type="hidden" name="tradeDate" value={tradeDate} />
        <input type="hidden" name="trades" value={JSON.stringify(trades)} />
        <button className="button button-primary" type="submit" disabled={!tradeDate}>Save detected trades for review →</button>
      </form>
    </>}
  </div>;
}
