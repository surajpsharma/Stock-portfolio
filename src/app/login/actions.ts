"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!email || !password) redirect("/login?error=missing");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const code = String(error.code || "");
    const message = String(error.message || "").toLowerCase();
    if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
      redirect("/login?error=unconfirmed");
    }
    if (error.status === 429 || code.includes("rate") || message.includes("rate limit")) {
      redirect("/login?error=rate-limit");
    }
    redirect("/login?error=invalid");
  }

  redirect("/dashboard");
}

export async function signUp(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");

  if (!email) redirect("/login?error=missing");
  if (password.length < 8) redirect("/login?error=weak-password");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    const code = String(error.code || "");
    const message = String(error.message || "").toLowerCase();
    if (error.status === 429 || code.includes("rate") || message.includes("rate limit")) {
      redirect("/login?error=rate-limit");
    }
    if (message.includes("already registered") || message.includes("already exists")) {
      redirect("/login?error=exists");
    }
    redirect("/login?error=signup");
  }

  if (data.user && data.user.identities?.length === 0) {
    redirect("/login?error=exists");
  }

  // When Supabase email confirmation is disabled, signup returns a session.
  // In that case, sign the user in immediately without asking them to verify email.
  if (data.session) {
    redirect("/dashboard");
  }

  // If confirmation is still enabled in Supabase, no session is returned.
  redirect("/login?message=check-email");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
