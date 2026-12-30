import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Settings,
  Sparkles,
  Shield,
  GraduationCap,
  Newspaper,
  HeartPulse,
  Flame,
  Compass,
  Map,
  Library,
  ScrollText,
  Target,
  Calendar,
  Trophy,
  MessagesSquare,
  Users,
  Globe2,
  SlidersHorizontal,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { useAuthStore } from "@/store/authStore";
import { useFeatures } from "@/hooks/useFeatures";
import type { FeatureKey } from "../../../workers/shared/features";

export const FEATURE_ICONS: Record<FeatureKey, LucideIcon> = {
  journey: GraduationCap,
  code: ScrollText,
  daily: Newspaper,
  feeds: MessagesSquare,
  alpha_body: HeartPulse,
  rel_fi: Flame,
  plans: Target,
  challenges: Trophy,
  rooms: Users,
  library: Library,
  events: Calendar,
  focus: Compass,
  my_chapter: Map,
  alpha_world: Globe2,
};

export function Sidebar() {
  const { member, clearSession } = useAuthStore();
  const { data, isAdmin } = useFeatures();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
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

  const linkClass = (active: boolean) =>
    cn(
      "relative flex items-center gap-3 px-2.5 lg:px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors min-h-[44px]",
      active
        ? "bg-card text-text-primary"
        : "text-text-secondary hover:bg-subtle hover:text-text-primary",
    );

  const isActive = (route: string) =>
    route === "/" ? pathname === "/" : pathname === route || pathname.startsWith(`${route}/`);

  const handleLogout = () => {
    clearSession();
    navigate({ to: "/" });
  };

  return (
    <aside className="hidden md:flex fixed inset-y-0 left-0 z-30 flex-col bg-background border-r border-divider w-[64px] lg:w-[240px] transition-all duration-200">
      <div className="h-14 flex items-center px-3 lg:px-6 border-b border-divider shrink-0">
        <Logo size="md" />
      </div>
      <nav className="flex-1 px-2 lg:px-3 py-5 space-y-5 overflow-y-auto overflow-x-hidden">
        <div className="space-y-1">
          {extraFeatures.length > 0 && (
            <p className="hidden lg:block px-3 pb-1 text-[10px] font-black uppercase tracking-[0.18em] text-text-secondary/70">
              Main
            </p>
          )}
          {primaryFeatures.map((feature) => {
            const Icon = FEATURE_ICONS[feature.key] ?? Compass;
            const active = isActive(feature.route);
            return (
              <Link
                key={feature.key}
                to={feature.route}
                className={linkClass(active)}
                title={feature.name}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-accent" />
                )}
                <Icon className="h-5 w-5 shrink-0" />
                <span className="hidden lg:inline truncate">{feature.name}</span>
              </Link>
            );
          })}
        </div>

        {extraFeatures.length > 0 && (
          <div className="space-y-1">
            <p className="hidden lg:block px-3 pb-1 text-[10px] font-black uppercase tracking-[0.18em] text-text-secondary/70">
              {isAdmin ? "All Modules" : "More"}
            </p>
            <div className="hidden lg:block h-px bg-divider mx-2 mb-2" />
            {extraFeatures.map((feature) => {
              const Icon = FEATURE_ICONS[feature.key] ?? Compass;
              const active = isActive(feature.route);
              return (
                <Link
                  key={feature.key}
                  to={feature.route}
                  className={linkClass(active)}
                  title={feature.name}
                >
                  {active && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-accent" />
                  )}
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="hidden lg:inline truncate">{feature.name}</span>
                </Link>
              );
            })}
          </div>
        )}

        {isAdmin && (
          <div className="space-y-1">
            <p className="hidden lg:block px-3 pb-1 text-[10px] font-black uppercase tracking-[0.18em] text-text-secondary/70">
              Administration
            </p>
            <div className="hidden lg:block h-px bg-divider mx-2 mb-2" />
            <Link
              to="/admin"
              className={linkClass(pathname === "/admin")}
              title="Admin Dashboard"
            >
              {pathname === "/admin" && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-accent" />
              )}
              <Shield className="h-5 w-5 shrink-0" />
              <span className="hidden lg:inline truncate">Admin Dashboard</span>
            </Link>
            <Link
              to="/admin/features"
              className={linkClass(pathname.startsWith("/admin/features"))}
              title="Feature Management"
            >
              {pathname.startsWith("/admin/features") && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-accent" />
              )}
              <SlidersHorizontal className="h-5 w-5 shrink-0" />
              <span className="hidden lg:inline truncate">Feature Management</span>
            </Link>
          </div>
        )}
      </nav>

      <div className="p-2 lg:p-3 border-t border-divider space-y-2 shrink-0">
        {member.subscription_tier === "free" && (
          <Link
            to="/subscription"
            className="hidden lg:flex items-center justify-center gap-2 rounded-xl btn-accent px-3 py-3 text-sm font-bold"
          >
            <Sparkles className="h-4 w-4" />
            <span>Upgrade</span>
          </Link>
        )}
        <div className="flex items-center gap-1">
          <Link
            to="/settings"
            className="flex items-center gap-2 px-2 py-2 rounded-xl hover:bg-subtle text-text-secondary"
            title="Settings"
          >
            <Settings className="h-5 w-5" />
            <span className="hidden lg:inline text-sm font-semibold">Settings</span>
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <Link
              to="/notifications"
              className="relative h-9 w-9 rounded-full hover:bg-subtle text-text-secondary flex items-center justify-center"
              title="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" />
            </Link>
            <ThemeToggle compact />
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="hidden lg:flex w-full items-center gap-2 px-2 py-2 rounded-xl hover:bg-subtle text-text-secondary text-sm font-semibold"
        >
          <LogOut className="h-5 w-5" />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
}
