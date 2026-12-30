import { useState, type ReactNode } from "react";
import { BottomNav } from "./BottomNav";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { MobileSidebar } from "./MobileSidebar";
import { motion } from "framer-motion";
import { useRouterState } from "@tanstack/react-router";
import { useAuthStore } from "@/store/authStore";

export function PageShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { isAuthenticated } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdminRoute = pathname.startsWith("/admin");
  return (
    <div className="min-h-dvh bg-background text-text-primary overflow-x-hidden">
      {!isAdminRoute && isAuthenticated && <Sidebar />}
      {!isAdminRoute && isAuthenticated && (
        <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />
      )}
      <div
        className={
          isAdminRoute
            ? "min-w-0"
            : isAuthenticated
              ? "min-w-0 md:pl-[64px] lg:pl-[240px]"
              : "min-w-0"
        }
      >
        {!isAdminRoute && isAuthenticated && <TopBar onMenuClick={() => setMobileOpen(true)} />}
        <main
          className={
            isAdminRoute
              ? "pb-0"
              : isAuthenticated
                ? "pb-24 md:pb-8"
                : "pb-24 md:pb-8"
          }
        >
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className={
              isAdminRoute
                ? ""
                : "max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 min-w-0"
            }
          >
            {children}
          </motion.div>
        </main>
        {!isAdminRoute && isAuthenticated && <BottomNav />}
      </div>
    </div>
  );
}
