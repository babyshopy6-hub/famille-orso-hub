import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { MemberAvatar } from "@/components/MemberAvatar";
import { cn } from "@/lib/utils";

export function AvatarUploader({
  memberId,
  userId,
  path,
  firstName,
  lastName,
  className,
}: {
  memberId: string;
  userId: string;
  path: string | null;
  firstName?: string | null;
  lastName?: string | null;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();

  async function onFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Choisissez une image.");
      return;
    }
    setBusy(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const key = `${userId}/${memberId}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("avatars")
        .upload(key, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { error } = await supabase
        .from("members")
        .update({ avatar_url: key })
        .eq("id", memberId);
      if (error) throw error;
      await queryClient.invalidateQueries();
      toast.success("Photo de profil mise à jour.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Téléversement impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("relative inline-block", className)}>
      <MemberAvatar path={path} firstName={firstName} lastName={lastName} className="size-14" />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        aria-label="Changer la photo de profil"
        className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        <Camera className="size-3.5" />
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void onFile(file);
        }}
      />
    </div>
  );
}
