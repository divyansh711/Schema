"use client";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { removeLegacyAdmin } from "@/lib/auth";
import NetworkStatus from "@/components/NetworkStatus";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { theme } = useStore();

  useEffect(() => {
    removeLegacyAdmin();
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <>
      {children}
      <NetworkStatus />
    </>
  );
}
