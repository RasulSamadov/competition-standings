"use client";

import { motion } from "framer-motion";
import type { Category } from "@/lib/types";
import { CATEGORY_STATUS_AZ } from "@/lib/view";
import { Pulse, Users, Robot } from "@phosphor-icons/react";

export function HeroArenaTile({
  eventName,
  category,
  totalCategories,
  totalRobots,
}: {
  eventName: string;
  category?: Category;
  totalCategories: number;
  totalRobots: number;
}) {
  const statusLabel = category ? CATEGORY_STATUS_AZ[category.status] : "—";

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 100, damping: 20, delay: 0.1 }}
      className="relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-gradient-to-br from-surface-2 to-surface p-6 md:p-8"
    >
      {/* Liquid-glass refraction edge */}
      <div className="absolute inset-0 pointer-events-none border border-white/10 rounded-[var(--radius-card)] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]" />

      {/* Soft ambient blobs */}
      <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-cyan/8 blur-3xl pointer-events-none" />

      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-2 h-2 rounded-full bg-live live-dot" />
          <span className="text-xs font-semibold uppercase tracking-wider text-live">Canlı arena</span>
        </div>

        <h3 className="font-display text-2xl md:text-3xl font-bold tracking-tight">{eventName}</h3>
        <p className="text-muted mt-2 text-sm max-w-[45ch]">
          {category
            ? `Hazırda ${category.name} kateqoriyası ${statusLabel.toLowerCase()} vəziyyətdədir.`
            : "Yarışa hazırlıq gedir. İlk kateqoriyanı admin paneldə yaradın."}
        </p>

        <div className="grid grid-cols-3 gap-3 mt-6">
          <TileMetric icon={<Pulse className="w-4 h-4" />} value={totalCategories} label="Kateqoriya" />
          <TileMetric icon={<Robot className="w-4 h-4" />} value={totalRobots} label="Robot" />
          <TileMetric
            icon={<Users className="w-4 h-4" />}
            value={category?.robots.length ?? 0}
            label="Aktiv kateqoriyada"
          />
        </div>

        {/* Animated bracket silhouette */}
        <div className="mt-6 h-16 rounded-xl border border-line bg-surface/60 overflow-hidden relative">
          <motion.div
            className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-primary/20 to-transparent"
            animate={{ x: ["-100%", "200%"] }}
            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          />
          <svg
            className="absolute inset-0 w-full h-full text-line-strong/40"
            preserveAspectRatio="none"
            viewBox="0 0 200 64"
          >
            <path
              d="M20 16 h40 v8 h20 v16 h-20 v8 h-40 Z M80 20 h40 v8 h20 v8 h-20 v8 h-40 Z M140 24 h40 v8 h20 v8 h-20 v8 h-40 Z"
              fill="currentColor"
            />
          </svg>
        </div>
      </div>
    </motion.div>
  );
}

function TileMetric({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
}) {
  return (
    <div className="rounded-xl bg-surface border border-line p-3">
      <div className="text-primary mb-1.5">{icon}</div>
      <div className="num text-xl font-bold">{value}</div>
      <div className="text-[0.6rem] uppercase tracking-wider text-faint mt-0.5">{label}</div>
    </div>
  );
}
