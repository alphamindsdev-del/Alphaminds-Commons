import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { CalendarPlus, ImagePlus, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { getMediaUrl, cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import {
  AdminModal,
  Field,
  GhostBtn,
  PrimaryBtn,
  TArea,
  TInput,
  TSelect,
  fromLocalInput,
  uploadWithProgress,
} from "@/components/admin/AdminKit";
import {
  FEED_CATEGORY_OPTIONS,
  type FeedCategory,
  type FeedPost,
} from "@/lib/feeds";

const EVENT_TYPES = [
  { value: "alpha_circle", label: "Alpha Circle" },
  { value: "beatlift", label: "BeatLift" },
  { value: "humanity_day", label: "Humanity Day" },
  { value: "book_club", label: "Book Club" },
  { value: "workshop", label: "Workshop" },
  { value: "swimming", label: "Swimming" },
  { value: "games", label: "Games" },
  { value: "summit", label: "Summit" },
  { value: "festival", label: "Festival" },
  { value: "other", label: "Other" },
];

const EVENT_FORMATS = [
  { value: "physical", label: "In person" },
  { value: "online", label: "Online" },
  { value: "hybrid", label: "Hybrid" },
];

interface MediaItem {
  id: string;
  key: string | null;
  url: string;
  type: "image" | "video";
  uploading: boolean;
  progress: number;
}

function inferMediaType(key: string): "image" | "video" {
  return /\.(mp4|webm|mov|m4v|ogv)(\?|$)/i.test(key) ? "video" : "image";
}

export function FeedComposerModal({
  onClose,
  editPost,
  isAdmin,
}: {
  onClose: () => void;
  editPost?: FeedPost | null;
  isAdmin: boolean;
}) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isEditing = !!editPost;

  const [category, setCategory] = useState<FeedCategory>(
    (editPost?.category as FeedCategory) || "discussion",
  );
  const [title, setTitle] = useState(editPost?.title ?? "");
  const [content, setContent] = useState(editPost?.content ?? "");
  const [linkUrl, setLinkUrl] = useState(editPost?.link_url ?? "");
  const [isOfficial, setIsOfficial] = useState(Boolean(editPost?.is_official));
  const [media, setMedia] = useState<MediaItem[]>(
    (editPost?.media_keys ?? []).map((key, index) => ({
      id: `${key}-${index}`,
      key,
      url: getMediaUrl(key),
      type: inferMediaType(key),
      uploading: false,
      progress: 100,
    })),
  );

  const [createEvent, setCreateEvent] = useState(false);
  const [eventType, setEventType] = useState("other");
  const [eventFormat, setEventFormat] = useState("physical");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [locationName, setLocationName] = useState("");
  const [onlineUrl, setOnlineUrl] = useState("");
  const [registrationUrl, setRegistrationUrl] = useState("");
  const [rsvpLimit, setRsvpLimit] = useState("");

  const categoryOptions = FEED_CATEGORY_OPTIONS.filter(
    (option) =>
      option.id !== "all" && (isAdmin || option.id !== "announcement"),
  );

  const handlePickFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = 4 - media.length;
    if (remaining <= 0) {
      toast.error("A post can include up to 4 media items.");
      return;
    }
    const picked = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      toast.error("Only the first media items that fit (max 4) were added.");
    }
    for (const file of picked) {
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      const type: "image" | "video" = file.type.startsWith("video/") ? "video" : "image";
      const url = URL.createObjectURL(file);
      setMedia((prev) => [
        ...prev,
        { id, key: null, url, type, uploading: true, progress: 1 },
      ]);
      uploadWithProgress(file, (pct) => {
        setMedia((prev) =>
          prev.map((item) => (item.id === id ? { ...item, progress: pct } : item)),
        );
      })
        .then((res) => {
          setMedia((prev) =>
            prev.map((item) =>
              item.id === id
                ? { ...item, key: res.r2_key, uploading: false, progress: 100 }
                : item,
            ),
          );
        })
        .catch((err: Error) => {
          toast.error(err.message ?? "Upload failed");
          setMedia((prev) => prev.filter((item) => item.id !== id));
        });
    }
  };

  const removeMedia = (id: string) => {
    setMedia((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.url.startsWith("blob:")) URL.revokeObjectURL(target.url);
      return prev.filter((item) => item.id !== id);
    });
  };

  const save = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      if (isEditing && editPost) {
        return apiFetch(`/v1/feeds/posts/${editPost.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      }
      return apiFetch("/v1/feeds/posts", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      toast.success(isEditing ? "Post updated" : "Post published");
      qc.invalidateQueries({ queryKey: ["feed-posts"] });
      qc.invalidateQueries({ queryKey: ["events"] });
      qc.invalidateQueries({ queryKey: ["admin", "events"] });
      onClose();
    },
    onError: (err: Error) => toast.error(err.message ?? "Failed to save post"),
  });

  const uploading = media.some((item) => item.uploading);
  const selectedCategoryLabel =
    FEED_CATEGORY_OPTIONS.find((option) => option.id === category)?.label ?? "Post";

  const handleSubmit = () => {
    if (!content.trim()) {
      toast.error("Write something before posting.");
      return;
    }
    if (uploading) {
      toast.error("Please wait for media uploads to finish.");
      return;
    }
    if (linkUrl.trim() && !/^https?:\/\//i.test(linkUrl.trim())) {
      toast.error("Link must start with http:// or https://");
      return;
    }
    if (!isEditing && isAdmin && category === "event" && createEvent) {
      if (!title.trim()) {
        toast.error("Add a title for the event.");
        return;
      }
      const startIso = fromLocalInput(startsAt);
      const endIso = fromLocalInput(endsAt);
      if (!startIso || !endIso) {
        toast.error("Event start and end times are required.");
        return;
      }
      if (new Date(endIso) <= new Date(startIso)) {
        toast.error("Event end time must be after start time.");
        return;
      }
    }

    const payload: Record<string, unknown> = {
      title: title.trim() || null,
      content: content.trim(),
      category,
      media_r2_keys: media.filter((item) => item.key).map((item) => item.key as string),
      link_url: linkUrl.trim() || null,
    };

    if (isAdmin) {
      const official = isOfficial || category === "announcement";
      payload.is_official = official;
      if (isEditing && (editPost?.content_kind === "event" || editPost?.event)) {
        payload.content_kind = "event";
      } else if (official || (category as string) === "announcement") {
        payload.content_kind = "official";
      } else {
        payload.content_kind = "standard";
      }
    }

    if (!isEditing && isAdmin && category === "event" && createEvent) {
      payload.category = "event";
      payload.content_kind = "event";
      payload.is_official = true;
      payload.event = {
        title: title.trim(),
        description: content.trim(),
        event_type: eventType,
        format: eventFormat,
        starts_at: fromLocalInput(startsAt),
        ends_at: fromLocalInput(endsAt),
        location_name: locationName.trim() || null,
        online_url: onlineUrl.trim() || null,
        registration_url: registrationUrl.trim() || null,
        rsvp_limit: rsvpLimit ? Number(rsvpLimit) : null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      };
    }

    save.mutate(payload);
  };

  return (
    <AdminModal
      open
      onClose={() => {
        if (!save.isPending) onClose();
      }}
      title={isEditing ? "Edit Post" : "Create Post"}
      size="lg"
      footer={
        <>
          <GhostBtn onClick={onClose}>Cancel</GhostBtn>
          <PrimaryBtn onClick={handleSubmit} disabled={save.isPending || uploading}>
            {save.isPending
              ? "Saving..."
              : isEditing
                ? "Save changes"
                : `Post to ${selectedCategoryLabel}`}
          </PrimaryBtn>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="block text-[11px] font-bold uppercase tracking-widest text-text-secondary mb-2">
            Category
          </p>
          <div className="flex flex-wrap gap-2">
            {categoryOptions.map((option) => {
              const active = category === option.id;
              const Icon = option.icon;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setCategory(option.id);
                    if (option.id === "announcement") setIsOfficial(true);
                    if (option.id !== "event") setCreateEvent(false);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-colors border",
                    active
                      ? "bg-accent-dark-green text-white border-accent-dark-green"
                      : "border-border text-text-secondary hover:text-text-primary hover:border-primary/30",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {option.label}
                </button>
              );
            })}
          </div>
          {category === "announcement" && (
            <p className="mt-2 text-[11px] font-semibold text-accent-dark-green">
              Announcements are official admin posts and are highlighted in the feed.
            </p>
          )}
        </div>

        <Field
          label={
            isAdmin && category === "event" && createEvent
              ? "Event title"
              : "Title (optional)"
          }
        >
          <TInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              category === "question"
                ? "Ask a clear question..."
                : category === "event"
                  ? "What's happening?"
                  : "Give your post a headline..."
            }
            maxLength={200}
          />
        </Field>

        <Field label="Content">
          <TArea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={5}
            maxLength={10000}
            placeholder="Share ideas, ask questions, discuss, or post an update..."
          />
        </Field>

        <Field label="Link (optional)">
          <TInput
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://..."
          />
        </Field>

        <div>
          <p className="block text-[11px] font-bold uppercase tracking-widest text-text-secondary mb-2">
            Media (optional · up to 4)
          </p>
          {media.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
              {media.map((item) => (
                <div
                  key={item.id}
                  className="relative aspect-square rounded-xl overflow-hidden border border-border bg-subtle/50"
                >
                  {item.type === "video" ? (
                    <video src={item.url} className="h-full w-full object-cover" muted playsInline />
                  ) : (
                    <img src={item.url} alt="" className="h-full w-full object-cover" />
                  )}
                  {item.uploading && (
                    <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-1.5 px-3">
                      <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                        <div
                          className="h-full bg-white rounded-full transition-all"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-white">
                        {item.progress}%
                      </span>
                    </div>
                  )}
                  {!item.uploading && (
                    <button
                      type="button"
                      onClick={() => removeMedia(item.id)}
                      className="absolute top-1.5 right-1.5 h-7 w-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                      aria-label="Remove media"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handlePickFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={media.length >= 4}
              className="inline-flex items-center gap-2 rounded-xl border border-dashed border-border px-4 py-2.5 text-xs font-bold text-text-secondary hover:text-text-primary hover:border-primary/40 disabled:opacity-50 transition-colors"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
              {media.length >= 4 ? "Media limit reached" : media.length > 0 ? "Add more media" : "Add photos or video"}
            </button>
            {uploading && (
              <span className="text-[11px] text-text-secondary inline-flex items-center gap-1">
                <Upload className="h-3 w-3" /> Uploading...
              </span>
            )}
          </div>
        </div>

        {isAdmin && category !== "announcement" && (
          <div className="flex items-start justify-between gap-4 rounded-xl border border-accent-dark-green/20 bg-accent-dark-green/[0.05] p-3.5">
            <div>
              <p className="text-sm font-bold text-text-primary">Official post</p>
              <p className="text-xs text-text-secondary">
                Highlight this post as an official update, advertisement, or announcement from the
                admin team.
              </p>
            </div>
            <Switch
              checked={isOfficial}
              onCheckedChange={setIsOfficial}
              aria-label="Mark as official"
            />
          </div>
        )}

        {isAdmin && category === "event" && !isEditing && (
          <div className="rounded-xl border border-accent-dark-green/20 bg-accent-dark-green/[0.04] p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex gap-2.5">
                <CalendarPlus className="h-5 w-5 text-accent-dark-green shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-text-primary">Create a formal event</p>
                  <p className="text-xs text-text-secondary">
                    Adds event details and RSVP to this post. Attendees can RSVP directly from the
                    feed or open the full event page.
                  </p>
                </div>
              </div>
              <Switch
                checked={createEvent}
                onCheckedChange={setCreateEvent}
                aria-label="Create formal event"
              />
            </div>

            {createEvent && (
              <div className="space-y-3 pt-1">
                <div className="grid sm:grid-cols-2 gap-3">
                  <Field label="Event type">
                    <TSelect value={eventType} onChange={(e) => setEventType(e.target.value)}>
                      {EVENT_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </TSelect>
                  </Field>
                  <Field label="Format">
                    <TSelect value={eventFormat} onChange={(e) => setEventFormat(e.target.value)}>
                      {EVENT_FORMATS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </TSelect>
                  </Field>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Field label="Starts at">
                    <TInput
                      type="datetime-local"
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                    />
                  </Field>
                  <Field label="Ends at">
                    <TInput
                      type="datetime-local"
                      value={endsAt}
                      onChange={(e) => setEndsAt(e.target.value)}
                    />
                  </Field>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Field label="Location name">
                    <TInput
                      value={locationName}
                      onChange={(e) => setLocationName(e.target.value)}
                      placeholder="e.g. Hub Auditorium"
                    />
                  </Field>
                  <Field label="RSVP limit (optional)">
                    <TInput
                      type="number"
                      min={1}
                      value={rsvpLimit}
                      onChange={(e) => setRsvpLimit(e.target.value)}
                      placeholder="Unlimited"
                    />
                  </Field>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <Field label="Online URL (optional)">
                    <TInput
                      value={onlineUrl}
                      onChange={(e) => setOnlineUrl(e.target.value)}
                      placeholder="https://..."
                    />
                  </Field>
                  <Field label="Registration URL (optional)">
                    <TInput
                      value={registrationUrl}
                      onChange={(e) => setRegistrationUrl(e.target.value)}
                      placeholder="https://..."
                    />
                  </Field>
                </div>
              </div>
            )}
          </div>
        )}

        {isAdmin && category === "event" && isEditing && editPost?.event && (
          <div className="rounded-xl border border-border bg-surface/60 p-3.5 text-xs text-text-secondary">
            This post is linked to an event. Event details and RSVPs stay available on the event
            page; editing here updates the post title and description.
          </div>
        )}
      </div>
    </AdminModal>
  );
}
