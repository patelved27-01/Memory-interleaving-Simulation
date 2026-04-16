"use client";

import { motion } from "framer-motion";
import { MemoryScene } from "../components/scene/MemoryScene";
import { ControlPanel } from "@/components/ui/ControlPanel";
import { ExplanationPanel } from "@/components/ui/ExplanationPanel";
import { Header } from "@/components/ui/Header";
import { Legend } from "@/components/ui/Legend";
import { MetricsPanel } from "@/components/ui/MetricsPanel";
import { SelectedInfoCard } from "@/components/ui/SelectedInfoCard";
import { Tooltip } from "@/components/ui/Tooltip";

export default function Page() {
  return (
    <main className="relative min-h-screen px-3 py-2 md:px-5 md:py-4" suppressHydrationWarning>
      <div className="mx-auto max-w-[1700px]" suppressHydrationWarning>
        <Header />

        <div className="grid gap-3 xl:grid-cols-[320px_1fr_360px]">
          <motion.div
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            className="glass-scroll max-h-[calc(100vh-120px)] space-y-3 overflow-auto pr-1"
          >
            <ControlPanel />
          </motion.div>

          <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="relative">
            <MemoryScene />
            <Tooltip />
          </motion.section>

          <motion.div
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            className="glass-scroll max-h-[calc(100vh-120px)] space-y-3 overflow-auto pl-1"
          >
            <MetricsPanel />
            <ExplanationPanel />
            <SelectedInfoCard />
            <Legend />
          </motion.div>
        </div>
      </div>
    </main>
  );
}
