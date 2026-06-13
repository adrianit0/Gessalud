"use client";

import { AppHeader } from "@/components/app-header";
import { AuthGuard } from "@/components/auth-guard";
import { BottomNav } from "@/components/bottom-nav";
import { AppDataProvider } from "@/features/shared/data-cache";

/** Authenticated shell: header + content + bottom navigation (T-10). */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <AppDataProvider>
        <div className="flex min-h-dvh flex-col">
          <AppHeader />
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col">{children}</div>
          <BottomNav />
        </div>
      </AppDataProvider>
    </AuthGuard>
  );
}
