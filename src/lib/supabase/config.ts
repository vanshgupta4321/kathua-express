import type { SupabaseClient } from "@supabase/supabase-js";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getAllowedAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const allowlist = getAllowedAdminEmails();
  // Fail closed: if ADMIN_EMAILS is not set, deny admin access.
  if (allowlist.length === 0) return false;
  return allowlist.includes(email.toLowerCase());
}

/**
 * Single source of truth for admin authorization: queries public.admin_users
 * (matching Postgres RLS policies). Falls back to ADMIN_EMAILS only if the
 * admin_users table does not exist yet (42P01) in an unmigrated database.
 */
export async function isAuthorizedAdmin(
  supabase: SupabaseClient,
  email?: string | null
): Promise<boolean> {
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return false;

  const { data, error } = await supabase
    .from("admin_users")
    .select("email")
    .eq("email", normalized)
    .maybeSingle();

  if (!error) {
    return Boolean(data?.email);
  }

  // Fallback only if admin_users table is missing during initial setup
  if (error.code === "42P01") {
    return isAllowedAdminEmail(normalized);
  }

  // Fail closed on unexpected database errors
  return false;
}
