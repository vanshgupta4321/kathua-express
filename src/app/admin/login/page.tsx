"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { sanitizeNextPath } from "@/lib/security";
import { useLanguage, useTheme } from "@/lib/preferences";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isHi = lang === "hi";
  const supabase = createSupabaseBrowserClient();
  const urlError = searchParams.get("error");
  const nextParam = searchParams.get("next");
  const safeNext = sanitizeNextPath(nextParam, "/admin");

  const urlErrorText =
    urlError === "unauthorized"
      ? isHi
        ? "यह ईमेल अधिकृत एडमिन सूची में नहीं है।"
        : "This email is not authorized for admin access."
      : urlError === "not_configured"
      ? isHi
        ? "सर्वर पर एडमिन ऑथ सेट नहीं है।"
        : "Admin authentication is not configured on the server."
      : urlError === "session_expired"
      ? isHi
        ? "30 मिनट की निष्क्रियता के बाद सुरक्षा के लिए ऑटो-लॉगआउट कर दिया गया। कृपया फिर से लॉगिन करें।"
        : "Signed out automatically after 30 minutes of inactivity. Please sign in again."
      : urlError === "auth_failed" || urlError === "missing_code"
      ? isHi
        ? "लॉगिन सत्र समाप्त हो गया। कृपया फिर से लॉगिन करें।"
        : "Sign-in session failed or expired. Please try again."
      : null;

  const displayError = errorMsg ?? urlErrorText;

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setErrorMsg(null);

    if (!supabase) {
      setErrorMsg(
        isHi
          ? "Supabase keys अभी सेट नहीं हैं। .env.local चेक करें।"
          : "Supabase is not configured yet. Check .env.local."
      );
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (error || !data.user) {
      setErrorMsg(
        isHi
          ? "ईमेल या पासवर्ड गलत है।"
          : error?.message || "Invalid email or password."
      );
      return;
    }

    try {
      localStorage.setItem("kathua_admin_last_active", String(Date.now()));
    } catch {
      // Ignore storage errors
    }

    router.push(safeNext);
    router.refresh();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-paper)] text-[var(--text-ink)] relative overflow-hidden">
      {/* Subtle Editorial Backdrop Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-28 -right-24 w-72 h-72 rounded-full bg-[#C81E1E]/8 dark:bg-[#C81E1E]/15 blur-3xl" />
        <div className="absolute -bottom-32 -left-24 w-80 h-80 rounded-full bg-amber-500/8 dark:bg-amber-500/10 blur-3xl" />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-10 w-full max-w-md mx-auto px-4 pt-5 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/80 dark:bg-[#161B22]/80 border border-gray-200/80 dark:border-[#262C36] text-xs font-semibold text-gray-700 dark:text-gray-300 hover:border-[#C81E1E]/40 transition backdrop-blur-md"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {isHi ? "मुख्य पृष्ठ" : "Back to News"}
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="w-9 h-9 rounded-full bg-white/80 dark:bg-[#161B22]/80 border border-gray-200/80 dark:border-[#262C36] flex items-center justify-center text-gray-700 dark:text-amber-300 cursor-pointer backdrop-blur-md transition"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </header>

      {/* Centered Mobile-First Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="w-full max-w-md bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] shadow-xl p-6 sm:p-8 space-y-6"
        >
          {/* Brand Identity */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="relative w-14 h-14 rounded-2xl overflow-hidden ring-2 ring-[#C81E1E]/25 dark:ring-red-500/35 shadow-md">
              <Image
                src="/images/kathua-express-mic-logo.jpg"
                alt="The Kathua Express Logo"
                fill
                priority
                sizes="56px"
                className="object-cover"
              />
            </div>

            <div>
              <div className="font-serif font-extrabold text-xl tracking-tight flex items-baseline justify-center gap-1.5">
                <span className="text-gray-900 dark:text-white">THE KATHUA</span>
                <span className="text-[#C81E1E] dark:text-red-400">EXPRESS</span>
              </div>
              <span className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-500/25 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                <Lock className="w-3 h-3" />
                {isHi ? "एडमिन डेस्क लॉगिन" : "Admin Desk Sign In"}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 leading-relaxed max-w-xs">
              {isHi
                ? "अपने रजिस्टर्ड एडमिन ईमेल और पासवर्ड से लॉगिन करें।"
                : "Sign in instantly with your registered admin email and password."}
            </p>
          </div>

          {/* Email + Password Form */}
          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5"
              >
                {isHi ? "एडमिन ईमेल" : "Admin Email"}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="your-email@gmail.com"
                  className="w-full h-12 pl-10 pr-4 rounded-2xl border border-gray-200 dark:border-[#262C36] bg-gray-50/70 dark:bg-[#0E1116] text-sm focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/30 focus:border-[#C81E1E]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5"
              >
                {isHi ? "पासवर्ड" : "Password"}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="••••••••"
                  className="w-full h-12 pl-10 pr-11 rounded-2xl border border-gray-200 dark:border-[#262C36] bg-gray-50/70 dark:bg-[#0E1116] text-sm focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/30 focus:border-[#C81E1E]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-2xl bg-[#C81E1E] hover:bg-[#991B1B] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer transition active:scale-[0.99] disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{isHi ? "लॉगिन करें" : "Sign In"}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Error Feedback */}
          {displayError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-500/25 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{displayError}</p>
            </div>
          )}

          {/* Footer Security Badge */}
          <div className="pt-3 border-t border-gray-200/80 dark:border-[#262C36] flex items-center justify-center text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-gray-500 dark:text-gray-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {supabase
                ? isHi
                  ? "सुरक्षित एडमिन एक्सेस · Supabase Auth"
                  : "Secured Admin Access · Supabase Auth"
                : isHi
                ? "Supabase Keys सेट नहीं हैं"
                : "Add Supabase Keys to Activate"}
            </span>
          </div>
        </motion.div>
      </main>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-paper)]" />}>
      <AdminLoginContent />
    </Suspense>
  );
}
