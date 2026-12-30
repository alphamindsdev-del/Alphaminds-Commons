import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, Search, ShieldCheck, UserPlus, Users, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Switch } from "@/components/ui/switch";
import { FEATURE_ICONS } from "@/components/layout/Sidebar";
import {
  AdminModal,
  GhostBtn,
  PrimaryBtn,
  SectionHeader,
  TInput,
} from "./AdminKit";
import type { ApiFeature } from "@/hooks/useFeatures";
import {
  isAdminRole,
  type FeatureKey,
  type FeatureRole,
} from "../../../workers/shared/features";

const ROLE_LABELS: Record<FeatureRole, string> = {
  member: "Members",
  moderator: "Moderators",
  house_lead: "House Leads",
};

const ROLE_OPTIONS: FeatureRole[] = ["member", "moderator", "house_lead"];

interface PendingChange {
  feature: ApiFeature;
  payload: {
    member_access?: boolean;
    nav_visible?: boolean;
    allowed_roles?: FeatureRole[];
    allowed_member_ids?: string[];
  };
  title: string;
  message: string;
  confirmLabel: string;
}

interface AdminMember {
  id: string;
  email: string;
  username: string;
  display_name: string;
  avatar_r2_key: string | null;
  role: string;
}

export function AdminFeatures() {
  const qc = useQueryClient();
  const [pending, setPending] = useState<PendingChange | null>(null);
  const [memberSearch, setMemberSearch] = useState<Record<string, string>>({});

  const { data, isLoading, isError, error } = useQuery<{
    data: ApiFeature[];
    role_options: string[];
  }>({
    queryKey: ["admin", "features"],
    queryFn: () => apiFetch<{ data: ApiFeature[]; role_options: string[] }>("/v1/admin/features"),
  });

  const membersQuery = useInfiniteQuery<{
    data: AdminMember[];
    pagination: { next_cursor: string | null; has_more: boolean; limit: number };
  }>({
    queryKey: ["admin", "members", "feature-picker"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const cursor = pageParam as string | null;
      return apiFetch(
        `/v1/admin/members?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      );
    },
    getNextPageParam: (lastPage) =>
      lastPage.pagination?.has_more ? lastPage.pagination.next_cursor : null,
  });

  const allMembers = useMemo(
    () => membersQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [membersQuery.data],
  );
  const memberMap = useMemo(() => {
    const map = new Map<string, AdminMember>();
    for (const m of allMembers) map.set(m.id, m);
    return map;
  }, [allMembers]);

  const mutation = useMutation({
    mutationFn: (change: PendingChange) =>
      apiFetch<{ success: boolean; feature: ApiFeature }>(
        `/v1/admin/features/${change.feature.key}`,
        {
          method: "PATCH",
          body: JSON.stringify(change.payload),
        },
      ),
    onSuccess: (_, change) => {
      toast.success(`${change.feature.name} updated`);
      qc.invalidateQueries({ queryKey: ["admin", "features"] });
      qc.invalidateQueries({ queryKey: ["features"] });
      if (change.payload.allowed_member_ids) {
        setMemberSearch((prev) => ({ ...prev, [change.feature.key]: "" }));
      }
      setPending(null);
    },
    onError: (err: Error) => {
      toast.error(err.message ?? "Failed to update feature");
    },
  });

  const requestAccessToggle = (feature: ApiFeature) => {
    const next = !feature.member_access;
    const roles = (feature.allowed_roles ?? []).map((r) => ROLE_LABELS[r] ?? r);
    const roleText = roles.length ? roles.join(", ") : "no roles selected";
    setPending({
      feature,
      payload: { member_access: next },
      title: next ? `Enable ${feature.name}?` : `Disable ${feature.name}?`,
      message: next
        ? `This makes ${feature.name} available to non-admin members whose role is allowed (${roleText}). ${
            !roles.length
              ? "No roles are selected yet, so only admins/founders will have access until you select at least one role."
              : "All members in those roles will be able to open it immediately."
          }`
        : `This turns off ${feature.name} for all non-admin roles. Individually allow-listed members keep access, and admins and founders keep full access.`,
      confirmLabel: next ? "Enable access" : "Disable access",
    });
  };

  const requestMemberToggle = (feature: ApiFeature, member: AdminMember, add: boolean) => {
    const current = feature.allowed_member_ids ?? [];
    const nextIds = add
      ? Array.from(new Set([...current, member.id]))
      : current.filter((id) => id !== member.id);
    const name = member.display_name || member.username;
    setPending({
      feature,
      payload: { allowed_member_ids: nextIds },
      title: add ? `Allow ${name} to access ${feature.name}?` : `Remove ${name}'s individual access?`,
      message: add
        ? `${name} (@${member.username}) will be able to open ${feature.name} even if their role is not allowed or member access is turned off.`
        : `${name} (@${member.username}) will follow the normal role-based access rules for ${feature.name}.`,
      confirmLabel: add ? "Allow member" : "Remove access",
    });
  };

  const requestNavToggle = (feature: ApiFeature) => {
    const next = !feature.nav_visible;
    setPending({
      feature,
      payload: { nav_visible: next },
      title: next ? `Show ${feature.name} in member navigation?` : `Hide ${feature.name} from member navigation?`,
      message: next
        ? `Members who already have access to ${feature.name} will see it in navigation. Access is unchanged.`
        : `${feature.name} will no longer appear in member navigation. Any member with direct link access can still reach it if access is enabled.`,
      confirmLabel: next ? "Show in navigation" : "Hide from navigation",
    });
  };

  const requestRoleToggle = (feature: ApiFeature, role: FeatureRole, checked: boolean) => {
    const current = feature.allowed_roles ?? [];
    const nextRoles = checked
      ? Array.from(new Set([...current, role]))
      : current.filter((item) => item !== role);
    setPending({
      feature,
      payload: { allowed_roles: nextRoles },
      title: `${checked ? "Grant" : "Remove"} ${ROLE_LABELS[role]} access to ${feature.name}?`,
      message: checked
        ? `${feature.name} will be available to ${
            role === "member" ? "all ordinary members" : ROLE_LABELS[role]
          } when member access is enabled.`
        : `${ROLE_LABELS[role]} will lose access to ${feature.name} (unless individually allow-listed). Admins and founders keep access.`,
      confirmLabel: checked ? "Save role access" : "Remove role access",
    });
  };

  const features = data?.data ?? [];
  const primary = features.filter((f) => f.primary);
  const additional = features.filter((f) => !f.primary);

  const renderFeature = (feature: ApiFeature) => {
    const Icon = FEATURE_ICONS[feature.key as FeatureKey];
    const allowedRoles = feature.allowed_roles ?? [];
    const access = Boolean(feature.member_access);
    const navVisible = Boolean(feature.nav_visible);
    return (
      <div
        key={feature.key}
        className="rounded-2xl border border-border bg-card p-4 sm:p-5 card-shadow"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {Icon && (
                <span className="h-9 w-9 rounded-xl bg-accent-dark-green/10 text-accent-dark-green flex items-center justify-center shrink-0">
                  <Icon className="h-4.5 w-4.5" />
                </span>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-text-primary">{feature.name}</h3>
                  <span className="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                    {feature.route}
                  </span>
                  {feature.primary && (
                    <span className="rounded-full bg-accent-dark-green/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-dark-green">
                      Primary
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs sm:text-sm text-text-secondary">{feature.description}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface/60 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {access ? (
                      <Eye className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <EyeOff className="h-4 w-4 text-text-secondary shrink-0" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-text-primary">Member access</p>
                      <p className="text-[11px] text-text-secondary">
                        {access ? "Available to allowed roles" : "Admins/founders only"}
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={access}
                    onCheckedChange={() => requestAccessToggle(feature)}
                    aria-label={`Toggle member access for ${feature.name}`}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface/60 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {navVisible ? (
                      <Eye className="h-4 w-4 text-accent-dark-green shrink-0" />
                    ) : (
                      <EyeOff className="h-4 w-4 text-text-secondary shrink-0" />
                    )}
                    <div>
                      <p className="text-xs font-bold text-text-primary">Navigation visibility</p>
                      <p className="text-[11px] text-text-secondary">
                        {navVisible ? "Shown in member navigation" : "Hidden from member navigation"}
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={navVisible}
                    onCheckedChange={() => requestNavToggle(feature)}
                    aria-label={`Toggle navigation visibility for ${feature.name}`}
                  />
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-border bg-surface/60 p-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-text-secondary" />
                <p className="text-xs font-bold text-text-primary">Role-specific access</p>
                {allowedRoles.length === 0 && (
                  <span className="rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 px-2 py-0.5 text-[10px] font-bold">
                    No roles selected
                  </span>
                )}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {ROLE_OPTIONS.map((role) => {
                  const checked = allowedRoles.includes(role);
                  return (
                    <label
                      key={role}
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        checked
                          ? "border-accent-dark-green/40 bg-accent-dark-green/10 text-text-primary"
                          : "border-border text-text-secondary hover:border-primary/30"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-[#16321F]"
                        checked={checked}
                        onChange={(e) => requestRoleToggle(feature, role, e.target.checked)}
                      />
                      {ROLE_LABELS[role]}
                    </label>
                  );
                })}
                <span className="text-[11px] text-text-secondary self-center">
                  Admins &amp; founders always have access
                </span>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-border bg-surface/60 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <UserPlus className="h-4 w-4 text-text-secondary" />
                <p className="text-xs font-bold text-text-primary">Individual access exceptions</p>
                <span className="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-bold text-text-secondary">
                  {(feature.allowed_member_ids ?? []).length} allowed
                </span>
              </div>
              <p className="mt-1 text-[11px] text-text-secondary">
                Allow specific members even when role-based access is off or their role is not
                selected. Admins and founders already have access.
              </p>

              {(feature.allowed_member_ids ?? []).length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {(feature.allowed_member_ids ?? []).map((id) => {
                    const selected = memberMap.get(id);
                    const label = selected
                      ? `${selected.display_name || selected.username} (@${selected.username})`
                      : `Member ${id.slice(0, 8)}…`;
                    return (
                      <span
                        key={id}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent-dark-green/30 bg-accent-dark-green/10 px-2.5 py-1 text-[11px] font-semibold text-text-primary"
                      >
                        <span className="truncate max-w-[220px]">{label}</span>
                        <button
                          type="button"
                          onClick={() =>
                            requestMemberToggle(
                              feature,
                              selected ?? {
                                id,
                                email: "",
                                username: id.slice(0, 8),
                                display_name: `Member ${id.slice(0, 8)}`,
                                avatar_r2_key: null,
                                role: "member",
                              },
                              false,
                            )
                          }
                          className="rounded-full p-0.5 text-text-secondary hover:bg-black/5 hover:text-text-primary"
                          aria-label={`Remove individual access for ${label}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              <div className="relative mt-2.5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary" />
                <TInput
                  value={memberSearch[feature.key] ?? ""}
                  onChange={(e) =>
                    setMemberSearch((prev) => ({ ...prev, [feature.key]: e.target.value }))
                  }
                  placeholder="Search members by name, username or email…"
                  className="pl-9 text-xs"
                />
              </div>

              {(memberSearch[feature.key] ?? "").trim().length > 0 && (
                <div className="mt-2 overflow-hidden rounded-xl border border-border bg-card">
                  {membersQuery.isLoading ? (
                    <p className="px-3 py-2.5 text-xs text-text-secondary">Loading members…</p>
                  ) : (
                    (() => {
                      const allowedIds = feature.allowed_member_ids ?? [];
                      const q = (memberSearch[feature.key] ?? "").trim().toLowerCase();
                      const matches = allMembers
                        .filter((m) => {
                          if (isAdminRole(m.role) || allowedIds.includes(m.id)) return false;
                          return `${m.display_name} ${m.username} ${m.email}`
                            .toLowerCase()
                            .includes(q);
                        })
                        .slice(0, 8);
                      if (matches.length === 0) {
                        return (
                          <p className="px-3 py-2.5 text-xs text-text-secondary">
                            No matching members found. Load more members if the list is not complete
                            yet.
                          </p>
                        );
                      }
                      return matches.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => requestMemberToggle(feature, m, true)}
                          className="flex w-full items-center gap-2 border-b border-divider/60 px-3 py-2 text-left last:border-b-0 hover:bg-subtle transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-text-primary">
                              {m.display_name || m.username}
                              <span className="ml-1 font-medium text-text-secondary">
                                @{m.username}
                              </span>
                            </p>
                            <p className="truncate text-[11px] text-text-secondary">{m.email}</p>
                          </div>
                          <span className="shrink-0 rounded-full bg-accent-dark-green/10 px-2 py-1 text-[10px] font-bold text-accent-dark-green">
                            Allow
                          </span>
                        </button>
                      ));
                    })()
                  )}
                </div>
              )}

              {membersQuery.hasNextPage && (
                <button
                  type="button"
                  onClick={() => membersQuery.fetchNextPage()}
                  disabled={membersQuery.isFetchingNextPage}
                  className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-accent-dark-green hover:underline disabled:opacity-60"
                >
                  {membersQuery.isFetchingNextPage ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : null}
                  Load more members
                </button>
              )}
              {membersQuery.isError && (
                <p className="mt-2 text-[11px] text-destructive">
                  Could not load members for the picker.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Feature Management"
        subtitle="Control which modules ordinary members can access and what appears in their navigation. Changes are saved centrally and enforced by the API."
      />

      <div className="rounded-2xl border border-accent-dark-green/20 bg-accent-dark-green/[0.06] p-4 flex items-start gap-3">
        <ShieldCheck className="h-5 w-5 text-accent-dark-green shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-text-secondary space-y-1">
          <p className="font-bold text-text-primary">
            Admins and founders are never locked out of modules or this control panel.
          </p>
          <p>
            <span className="font-semibold text-text-primary">Access</span> decides whether a
            non-admin member can open a feature (enforced by both the API and the web app).{" "}
            <span className="font-semibold text-text-primary">Navigation visibility</span> only
            controls whether an accessible feature is listed in member navigation. Members always
            keep the four primary items that remain enabled.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-border bg-card p-10 flex items-center justify-center text-text-secondary gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading feature settings...
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">
          {(error as Error)?.message ?? "Could not load feature settings."}
        </div>
      ) : (
        <>
          <div className="space-y-3">
            <h3 className="text-sm font-black uppercase tracking-[0.14em] text-text-secondary">
              Primary member destinations
            </h3>
            {primary.map(renderFeature)}
          </div>
          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-black uppercase tracking-[0.14em] text-text-secondary">
              Additional modules
            </h3>
            {additional.map(renderFeature)}
          </div>
        </>
      )}

      <AdminModal
        open={!!pending}
        onClose={() => {
          if (!mutation.isPending) setPending(null);
        }}
        title={pending?.title ?? "Confirm change"}
        footer={
          <>
            <GhostBtn onClick={() => setPending(null)}>Cancel</GhostBtn>
            <PrimaryBtn
              onClick={() => pending && mutation.mutate(pending)}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "Saving..." : pending?.confirmLabel ?? "Confirm"}
            </PrimaryBtn>
          </>
        }
      >
        <p className="text-sm text-text-secondary leading-relaxed">{pending?.message}</p>
      </AdminModal>
    </div>
  );
}
