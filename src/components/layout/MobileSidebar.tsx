import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  X,
  Settings,
  Sparkles,
  Shield,
  LogOut,
  Moon,
  Sun,
  Compass,
  SlidersHorizontal,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { Avatar } from "@/components/common/Avatar";
import { useTheme } from "@/hooks/useTheme";
import { useAuthStore } from "@/store/authStore";
import { useFeatures } from "@/hooks/useFeatures";
import { FEATURE_ICONS } from "./Sidebar";

export function MobileSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { member, clearSession } = useAuthStore();
  const { theme, toggle } = useTheme();
  const { data, isAdmin } = useFeatures();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  if (!member) return null;

  const features = [...data.features].sort((a, b) => a.order - b.order);
  const isVisibleToMember = (feature: (typeof features)[number]) =>
    feature.member_nav && feature.access && feature.nav_visible;
  const primaryFeatures = features.filter(
    (feature) => feature.primary && (isAdmin || isVisibleToMember(feature)),
  );
  const extraFeatures = features.filter(
    (feature) => !feature.primary && (isAdmin || isVisibleToMember(feature)),
  );

  const handleLogout = () => {
    clearSession();
    onClose();
    navigate({ to: "/" });
  };

  const isActive = (route: string) =>
    route === "/" ? pathname === "/" : pathname === route || pathname.startsWith(`${route}/`);

  const renderFeatureLink = (feature: (typeof features)[number]) => {
    const Icon = FEATURE_ICONS[feature.key] ?? Compass;
    const active = isActive(feature.route);
    return (
      <Link
        key={feature.key}
        to={feature.route}
        onClick={onClose}
        className={cn(
          "relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors min-h-[44px]",
          active
            ? "bg-card text-text-primary"
            : "text-text-secondary hover:bg-subtle hover:text-text-primary",
        )}
      >
        {active && (
          <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-accent" />
        )}
        <Icon className="h-5 w-5 shrink-0" />
        <span className="flex-1 truncate">{feature.name}</span>
      </Link>
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="fixed inset-y-0 left-0 z-50 w-[min(300px,85vw)] max-w-[85vw] flex flex-col bg-surface overflow-x-hidden"
          >
            <div className="flex items-center justify-between px-4 h-14 shrink-0 border-b border-divider">
              <Logo size="sm" />
              <button
                onClick={onClose}
                className="h-9 w-9 rounded-full bg-subtle flex items-center justify-center hover:bg-border transition-colors shrink-0"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-4 py-4 shrink-0">
              <Link to="/profile" onClick={onClose} className="flex items-center gap-3 min-w-0">
                <Avatar name={member.display_name} size="md" src={member.avatar_url} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm truncate text-text-primary">
                    {member.display_name}
                  </p>
                  <p className="text-xs text-text-secondary truncate">@{member.username} · View profile</p>
                </div>
              </Link>
            </div>

            <div className="mx-4 h-px bg-border shrink-0" />

            <nav className="flex-1 px-2 py-3 overflow-y-auto overflow-x-hidden">
              <div className="space-y-0.5">{primaryFeatures.map(renderFeatureLink)}</div>

              {extraFeatures.length > 0 && (
                <div className="mt-4 space-y-0.5">
                  <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.18em] text-text-secondary/70">
                    {isAdmin ? "All Modules" : "More"}
                  </p>
                  {extraFeatures.map(renderFeatureLink)}
                </div>
              )}

              {isAdmin && (
                <div className="mt-4 space-y-0.5">
                  <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.18em] text-text-secondary/70">
                    Administration
                  </p>
                  <Link
                    to="/admin"
                    onClick={onClose}
                    className={cn(
                      "relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors min-h-[44px]",
                      pathname === "/admin"
                        ? "bg-card text-text-primary"
                        : "text-text-secondary hover:bg-subtle hover:text-text-primary",
                    )}
                  >
                    <Shield className="h-5 w-5 shrink-0" />
                    <span className="flex-1 truncate">Admin Dashboard</span>
                  </Link>
                  <Link
                    to="/admin/features"
                    onClick={onClose}
                    className={cn(
                      "relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors min-h-[44px]",
                      pathname.startsWith("/admin/features")
                        ? "bg-card text-text-primary"
                        : "text-text-secondary hover:bg-subtle hover:text-text-primary",
                    )}
                  >
                    <SlidersHorizontal className="h-5 w-5 shrink-0" />
                    <span className="flex-1 truncate">Feature Management</span>
                  </Link>
                </div>
              )}
            </nav>

            <div className="mx-4 h-px bg-border shrink-0" />

            <div className="px-2 py-3 space-y-0.5 shrink-0">
              {member.subscription_tier === "free" && (
                <Link
                  to="/subscription"
                  onClick={onClose}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl btn-accent text-sm font-bold min-h-[44px]"
                >
                  <Sparkles className="h-5 w-5" />
                  <span>Upgrade</span>
                </Link>
              )}
              <div className="flex items-center justify-between px-1">
                <Link
                  to="/settings"
                  onClick={onClose}
                  className="flex flex-1 items-center gap-3 px-2 py-2.5 rounded-xl text-sm font-medium text-text-secondary hover:bg-subtle hover:text-text-primary transition-colors min-h-[44px]"
                >
                  <Settings className="h-5 w-5 shrink-0" />
                  <span className="flex-1">Settings</span>
                </Link>
                <button
                  onClick={toggle}
                  className="h-9 w-9 rounded-full bg-subtle flex items-center justify-center hover:bg-border transition-colors shrink-0"
                  aria-label="Toggle theme"
                >
                  {theme === "light" ? (
                    <Moon className="h-4 w-4" />
                  ) : (
                    <Sun className="h-4 w-4" />
                  )}
                </button>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-text-secondary hover:bg-subtle hover:text-text-primary transition-colors w-full text-left min-h-[44px]"
              >
                <LogOut className="h-5 w-5 shrink-0" />
                <span>Log out</span>
              </button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
