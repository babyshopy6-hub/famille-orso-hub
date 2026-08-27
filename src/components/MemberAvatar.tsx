import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
    <Avatar className={cn("size-11 border border-border", className)}>
      {url ? <AvatarImage src={url} alt={`${firstName ?? ""} ${lastName ?? ""}`.trim()} /> : null}
      <AvatarFallback className="bg-accent/40 font-display text-sm font-semibold text-accent-foreground">
        {initials(firstName, lastName)}
      </AvatarFallback>
    </Avatar>
  );
}
