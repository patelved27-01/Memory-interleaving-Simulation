"use client";

import { motion } from "framer-motion";
import { PropsWithChildren } from "react";

interface ConfigSectionProps extends PropsWithChildren {
  title: string;
  subtitle?: string;
}

export function ConfigSection({ title, subtitle, children }: ConfigSectionProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="rounded-2xl border border-cyan-400/20 bg-panel p-4 shadow-glass backdrop-blur"
    >
      <header className="mb-3">
        <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-200">{title}</h3>
        {subtitle ? <p className="mt-1 text-xs text-slate-300/90">{subtitle}</p> : null}
      </header>
      <div className="space-y-3">{children}</div>
    </motion.section>
  );
}
