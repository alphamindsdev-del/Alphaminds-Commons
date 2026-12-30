import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { LockKeyhole, Loader2 } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import {
  canAccessAny,
  featureAccess,
  getPathFeatureRequirement,
  useFeatures,
} from "@/hooks/useFeatures";

export function FeatureUnavailable({ featureName }: { featureName?: string }) {
  const { data } = useFeatures();
  const feedsAvailable = featureAccess(data, "feeds");
  const homeAvailable = featureAccess(data, "journey") || featureAccess(data, "code") || featureAccess(data, "daily");
  const target = feedsAvailable ? "/feeds" : "/";
  const label = feedsAvailable ? "Go to Feeds" : homeAvailable ? "Go home" : "Back to start";
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-7 text-center card-shadow">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-accent-dark-green/10 text-accent-dark-green flex items-center justify-center">
          <LockKeyhole className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-text-primary">
          {featureName ? `${featureName} is not available` : "This space is not available"}
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          An administrator has turned this feature off or restricted access for your role.
          Contact your community admin if you think you should have access.
        </p>
        <Link
          to={target}
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-accent-dark-green px-5 py-2.5 text-sm font-bold text-white"
        >
          {label}
        </Link>
      </div>
    </div>
  );
}

export function FeatureGate({ children }: { children: ReactNode }) {
  const { isAuthenticated, member } = useAuthStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data, isLoading, isError, isAdmin } = useFeatures();
  const requirement = getPathFeatureRequirement(pathname);

  if (!isAuthenticated || !requirement) return <>{children}</>;

  // Wait for server-provided config on first load so hidden pages don't flash.
  if (isLoading && !isError) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center text-text-secondary">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (isAdmin) return <>{children}</>;

  if (!canAccessAny(data, requirement, member?.role)) {
    const feature = data.features.find((f) => requirement.includes(f.key));
    const name = requirement.length === 1 ? feature?.name : undefined;
    return <FeatureUnavailable featureName={name} />;
  }

  return <>{children}</>;
}
