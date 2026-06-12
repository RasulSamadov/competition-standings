"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight, ShieldCheck } from "@phosphor-icons/react";
import { loginAdmin } from "@/lib/client";
import { Logo } from "@/components/SiteShell";

export default function AdminLoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const rawNext = params.get("next") || "/admin";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\")
      ? rawNext
      : "/admin";

  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await loginAdmin(user.trim(), pass);
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş alınmadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col md:flex-row">
      {/* Brand world — hidden on mobile */}
      <div className="hidden md:flex md:w-1/2 relative overflow-hidden bg-surface items-center justify-center p-12">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-1/3 -left-1/4 w-[140%] h-[140%] rounded-full bg-primary/5 blur-3xl" />
          <div className="absolute bottom-0 right-0 w-[80%] h-[80%] rounded-full bg-cyan/5 blur-3xl" />
        </div>
        <div className="relative z-10 max-w-md">
          <div className="flex items-center gap-3 mb-8">
            <Logo className="w-10 h-10" />
            <span className="font-display text-2xl font-bold tracking-tight">
              SUMO<span className="text-primary">ARENA</span>
            </span>
          </div>
          <h2 className="font-display text-5xl font-bold tracking-tighter leading-none mb-6">
            Robot döyüşlərinin idarə mərkəzi.
          </h2>
          <p className="text-muted text-lg leading-relaxed max-w-[55ch]">
            Qruplar, canlı hesablar və pley-off bracket-i bir paneldə idarə edin.
          </p>
          <div className="mt-10 flex items-center gap-4">
            <div className="glass px-4 py-3 rounded-2xl flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-live live-dot" />
              <span className="text-sm font-medium">Canlı monitora bağlı</span>
            </div>
            <div className="glass px-4 py-3 rounded-2xl flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-primary" />
              <span className="text-sm font-medium">Təsdiqlənmiş admin</span>
            </div>
          </div>
        </div>
      </div>

      {/* Form side */}
      <div className="flex-1 flex items-start md:items-center justify-center px-6 py-12 md:p-12">
        <motion.form
          onSubmit={submit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 100, damping: 20 }}
          className="w-full max-w-sm"
        >
          <div className="md:hidden flex items-center gap-2.5 mb-8">
            <Logo className="w-8 h-8" />
            <span className="font-display text-xl font-bold tracking-tight">
              SUMO<span className="text-primary">ARENA</span>
            </span>
          </div>

          <div className="mb-8">
            <h1 className="font-display text-3xl font-bold tracking-tight">Admin girişi</h1>
            <p className="text-muted mt-2">Bal yazmaq və yarışı idarə etmək üçün daxil olun.</p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="user">
                İstifadəçi adı
              </label>
              <input
                id="user"
                className="field"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                autoFocus
                autoComplete="username"
              />
            </div>
            <div>
              <label className="label" htmlFor="pass">
                Şifrə
              </label>
              <input
                id="pass"
                type="password"
                className="field"
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                autoComplete="current-password"
              />
            </div>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 text-sm text-live bg-live/10 border border-live/30 rounded-lg px-3 py-2.5"
            >
              {error}
            </motion.div>
          )}

          <motion.button
            type="submit"
            disabled={busy || !user || !pass}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98, y: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            className="btn btn-primary w-full mt-6"
          >
            {busy ? "Yoxlanılır…" : "Daxil ol"}
            {!busy && <ArrowRight className="w-4 h-4" />}
          </motion.button>

          <p className="mt-6 text-center text-xs text-faint">
            <Link href="/" className="hover:text-muted transition-colors">
              Ana səhifəyə qayıt
            </Link>
          </p>
        </motion.form>
      </div>
    </div>
  );
}
