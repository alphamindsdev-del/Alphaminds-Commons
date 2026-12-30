import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, Menu } from "lucide-react";
import { Logo } from "./Logo";
import { Avatar } from "@/components/common/Avatar";
import { useAuthStore } from "@/store/authStore";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

function spaceLabel(pathname: string): string | null {
  if (
    pathname.startsWith("/alpha-body") ||
    pathname.startsWith("/wellness-clinic") ||
    pathname.startsWith("/beatlift") ||
    pathname.startsWith("/health-")
  ) {
    return "ALPHABODY SPACE";
  }
  if (pathname.startsWith("/alpha-world")) return "ALPHAWORLD SPACE";
  if (pathname.startsWith("/feeds")) return "COMMUNITY FEEDS";
  if (pathname.startsWith("/rel-fi")) return "REL-FI GAME";
  if (
    pathname === "/" ||
    pathname.startsWith("/journey") ||
    pathname.startsWith("/code") ||
    pathname.startsWith("/alpha-minds-daily") ||
    pathname.startsWith("/events") ||
    pathname.startsWith("/challenges") ||
    pathname.startsWith("/library") ||
    pathname.startsWith("/rooms") ||
    pathname.startsWith("/plans")
  ) {
    return "ALPHAMIND SPACE";
  }
  return null;
}

export function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  const { member } = useAuthStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const label = spaceLabel(pathname);
  const { data: unreadData } = useQuery({
    queryKey: ["unread-notifications"],
    queryFn: () => apiFetch<{ unread_count: number }>("/v1/me/notifications?limit=1"),
    refetchInterval: 30000,
    enabled: !!member,
  });
  const unread = unreadData?.unread_count ?? 0;
  if (!member) return null;

  return (
    <header className="sticky top-0 z-30 bg-accent-dark-green text-white shadow-[0_2px_12px_rgba(0,0,0,0.12)]">
      {/* Mobile header */}
      <div className="md:hidden relative flex items-center justify-between px-4 h-14">
        <button
          onClick={onMenuClick}
          className="h-10 w-10 -ml-2 flex items-center justify-center text-white"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center max-w-[55%]">
          <Logo size="sm" onDark />
          {label && (
            <span className="mt-0.5 text-[8px] font-black uppercase tracking-[0.18em] text-accent whitespace-nowrap">
              {label}
            </span>
          )}
        </div>
        <Link
          to="/notifications"
          className="relative h-10 w-10 -mr-2 flex items-center justify-center text-white"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute top-1.5 right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-accent text-[10px] font-bold text-accent-foreground flex items-center justify-center leading-none">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Link>
      </div>

      {/* Desktop header */}
      <div className="hidden md:flex items-center justify-between h-14 px-6 lg:px-10">
        <div className="flex items-center gap-4 min-w-0">
          <Logo size="sm" onDark />
          {label && (
            <>
              <span className="h-5 w-px bg-white/20" />
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-accent truncate">
                {label}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/notifications"
            className="relative h-10 w-10 rounded-full flex items-center justify-center text-white/85 hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
            {unread > 0 && (
              <span className="absolute top-1 right-1 h-4 min-w-[16px] px-1 rounded-full bg-accent text-[10px] font-bold text-accent-foreground flex items-center justify-center leading-none">
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </Link>
          <Link
            to="/profile"
            className="flex items-center gap-2 rounded-full pl-1 pr-3 py-1 hover:bg-white/10 transition-colors min-w-0"
          >
            <Avatar
              name={member.display_name}
              size="sm"
              src={member.avatar_url}
              className="ring-2 ring-white/25"
            />
            <span className="text-sm font-semibold text-white truncate max-w-[140px]">
              {member.display_name}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
