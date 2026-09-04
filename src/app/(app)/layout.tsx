"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { useAppStore } from "@/store/app-store";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const user = useAppStore((s) => s.user);
  const hasHydrated = useAppStore((s) => s.hasHydrated);
  const router = useRouter();
  useEffect(() => {
    if (hasHydrated && !user) router.replace("/login");
  }, [hasHydrated, user, router]);

  if (!hasHydrated) return null;
  return <AppShell>{children}</AppShell>;
}
