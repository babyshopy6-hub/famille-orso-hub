import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { formatDate, useMe } from "@/lib/orso";
import { PageHeader } from "@/components/AppShell";
import { MessageFeed, MessageComposer } from "@/components/MessageFeed";

export const Route = createFileRoute("/_authenticated/discussions")({
  head: () => ({
    meta: [
      { title: "Discussions familiales — Famille Orso" },
      {
        name: "description",
        content:
          "L'espace de discussion ouvert à tous les membres de la famille Orso : annonces, nouvelles et échanges du quotidien.",
      },
      { property: "og:title", content: "Discussions familiales — Famille Orso" },
      { property: "og:description", content: "Échanges ouverts à toute la famille Orso." },
    ],
  }),
  component: Discussions,
});

function Discussions() {
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  const { data: messages } = useQuery({
    queryKey: ["messages", "public"],
    queryFn: async () => {
      const { data } = await supabase
        .from("messages")
        .select("id, title, body, created_at, author_id")
        .eq("scope", "public")
        .order("created_at", { ascending: false });
      const { data: members } = await supabase.from("members").select("id, first_name, last_name");
      const byId = new Map((members ?? []).map((m) => [m.id, `${m.first_name} ${m.last_name}`]));
      return (data ?? []).map((m) => ({
        ...m,
        author: (m.author_id ? byId.get(m.author_id) : null) ?? "Membre",
      }));
    },
  });

  async function post(title: string, body: string) {
    if (!me?.memberId) return;
    setBusy(true);
    const { error } = await supabase
      .from("messages")
      .insert({ scope: "public", title, body, author_id: me.memberId });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return false;
    }
    toast.success("Message publié.");
    queryClient.invalidateQueries({ queryKey: ["messages", "public"] });
    return true;
  }

  return (
    <div>
      <PageHeader
        title="Discussions familiales"
        subtitle="Un fil ouvert à tous les membres — nouvelles, entraide et souvenirs"
      />
      <MessageComposer onSubmit={post} busy={busy} />
      <MessageFeed
        messages={(messages ?? []).map((m) => ({
          id: m.id,
          title: m.title,
          body: m.body,
          author: m.author,
          date: formatDate(m.created_at, true),
        }))}
      />
    </div>
  );
}
