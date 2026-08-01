"use client";

import type { ReactNode } from "react";
import { LabProvider } from "@/components/layout/lab-context";
import { Sidebar } from "@/components/layout/sidebar";
import { TopControls } from "@/components/layout/top-controls";
import { TracePanel } from "@/components/traces/trace-panel";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <LabProvider>
      <div className="flex min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <div className="hidden md:block">
          <Sidebar />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <TopControls />
          <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <main className="min-w-0 overflow-y-auto p-4 md:p-6">{children}</main>
            <div className="hidden lg:block">
              <TracePanel />
            </div>
          </div>
        </div>
      </div>
    </LabProvider>
  );
}
