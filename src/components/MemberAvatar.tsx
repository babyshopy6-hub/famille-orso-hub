import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export function useAvatarUrl(path: string | null | undefined) {
  return useQuery({
    queryKey: ["avatar-url", path],
    enabled: Boolean(path),
    staleTime: 1000 * 60 * 30,
    queryFn: async () => {
      const { data } = await supabase.storage.from("avatars").createSignedUrl(path!, 60 * 60);
      return data?.signedUrl ?? null;
    },
  });
}

export function initials(firstName?: string | null, lastName?: string | null) {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

export function MemberAvatar({
  path,
  firstName,
  lastName,
  className,
}: {
  path: string | null | undefined;
  firstName?: string | null | undefined;
  lastName?: string | null | undefined;
  className?: string | undefined;
}) {
  const { data: url } = useAvatarUrl(path);
  return (
    <span
      className={cn(
        "relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-accent/40",
        className,
      )}
    >
      {url ? (
        <img
          src={url}
          alt={`${firstName ?? ""} ${lastName ?? ""}`.trim() || "Photo de profil"}
          className="size-full object-cover"
          loading="lazy"
        />
      ) : (
        <span className="font-display text-sm font-semibold text-accent-foreground">
          {initials(firstName, lastName)}
        </span>
      )}
    </span>
  );
}
