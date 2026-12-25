"use server";

import { randomUUID } from "crypto";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

function fail(code: string): never {
  redirect(`/dashboard?uploadError=${code}`);
}

export async function uploadBrokerFile(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const file = formData.get("file");
  const broker = String(formData.get("broker") || "").trim();

  const brokers = ["groww", "zerodha", "upstox", "angel_one", "5paisa", "dhan", "other"];
  if (!brokers.includes(broker)) fail("broker");
  if (!(file instanceof File) || file.size === 0) fail("file");
  if (file.size > MAX_FILE_SIZE) fail("size");

  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  const isCsv = ["csv"].includes(extension) || ["text/csv", "application/csv", "application/vnd.ms-excel"].includes(file.type);
  const isPdf = extension === "pdf" || file.type === "application/pdf";
  const isImage = ["png", "jpg", "jpeg", "webp"].includes(extension) || file.type.startsWith("image/");
  if (!ALLOWED_TYPES.has(file.type) && !(isCsv || isPdf || isImage)) fail("type");

  const sourceType = isCsv ? "csv" : isPdf ? "contract_note" : "screenshot";
  const safeExtension = extension.replace(/[^a-z0-9]/g, "").slice(0, 8) || (isPdf ? "pdf" : isCsv ? "csv" : "img");
  const storagePath = `${user.id}/${randomUUID()}.${safeExtension}`;

  const { error: storageError } = await supabase.storage
    .from("trade-imports")
    .upload(storagePath, file, {
      contentType: file.type || (isPdf ? "application/pdf" : isCsv ? "text/csv" : "application/octet-stream"),
      upsert: false,
    });

  if (storageError) fail("storage");

  const { error: insertError } = await supabase.from("import_jobs").insert({
    user_id: user.id,
    source_type: sourceType,
    storage_path: storagePath,
    original_filename: file.name.slice(0, 255),
    status: "uploaded",
    extracted_data: { broker },
  });

  if (insertError) {
    await supabase.storage.from("trade-imports").remove([storagePath]);
    fail("save");
  }

  redirect("/dashboard?uploaded=1");
}
