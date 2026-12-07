"use client";

import dynamic from "next/dynamic";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

const GrokBot = dynamic(() => import("@/components/chat/grok-bot").then((mod) => mod.GrokBot), {
  ssr: false,
});

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <TooltipProvider delayDuration={200}>
        {children}
        <GrokBot />
        <Toaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}
