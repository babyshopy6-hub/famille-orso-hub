import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { formatDate, useMe } from "@/lib/orso";
import {
  addDocument,
  confirmDocumentDeletion,
  getDocumentUrl,
  listDocuments,
  repostToPublic,
  requestDocumentDeletion,
  setPresidentUnavailable,
} from "@/lib/orso.functions";
import { PageHeader } from "@/components/AppShell";
import { MessageComposer, MessageFeed } from "@/components/MessageFeed";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/bureau")({
  head: () => ({
    meta: [
      { title: "Espace du Bureau — Famille Orso" },
      {
        name: "description",
        content:
          "Espace réservé aux membres du Bureau de la famille Orso : discussions internes, archive documentaire et suppression à double validation.",
      },
      { property: "og:title", content: "Espace du Bureau — Famille Orso" },
      { property: "og:description", content: "Discussions internes et archive du Bureau." },
    ],
  }),
  validateSearch: (
    search: Record<string, unknown>,
  ): { section?: "organigramme" | "discussions" | "archive" } => {
    const value = search["section"];
    return value === "discussions" || value === "archive" || value === "organigramme"
      ? { section: value }
      : {};
  },
  component: Bureau,
});

const SECTIONS = [
  { value: "organigramme", label: "Organigramme" },
  { value: "discussions", label: "Discussions internes" },
  { value: "archive", label: "Archive" },
] as const;

const DOC_TYPES = [
  { value: "minutes", label: "Procès-verbal" },
  { value: "report", label: "Rapport" },
  { value: "statutes", label: "Statuts" },
  { value: "other", label: "Autre" },
] as const;

function Bureau() {
  const { data: me, isLoading } = useMe();
  const section = Route.useSearch().section ?? "organigramme";

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;

  if (!me?.roleCode) {
    return (
      <div className="card-soft mx-auto max-w-lg p-8 text-center">
        <h1 className="font-display text-2xl">Espace réservé au Bureau</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Cet espace — discussions internes et archive — est accessible uniquement aux membres
          exerçant actuellement un office au Bureau de la famille.
        </p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Espace du Bureau"
        subtitle={`${me.roleTitle} · discussions internes et archive`}
        {...(me.roleCode === "president" ? { action: <PresidentAvailability /> } : {})}
      />
      <div className="mb-6 flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <Link
            key={s.value}
            to="/bureau"
            search={{ section: s.value }}
            className={
              section === s.value
                ? "rounded-full bg-primary px-4 py-1.5 text-sm font-semibold text-primary-foreground"
                : "rounded-full border border-border bg-card px-4 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            }
          >
            {s.label}
          </Link>
        ))}
      </div>

      {section === "organigramme" ? <Organigramme /> : null}
      {section === "discussions" ? <BoardDiscussions memberId={me.memberId} /> : null}
      {section === "archive" ? <Archive roleCode={me.roleCode} /> : null}
    </div>
  );
}

function Organigramme() {
  const { data: roles } = useQuery({
    queryKey: ["organigramme"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("board_roles")
        .select("id, code, title, board_assignments(active, members(first_name, last_name))")
        .order("title");
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {(roles ?? []).map((role) => {
        const holder = (role.board_assignments ?? []).find((a) => a.active)?.members as
          | { first_name: string; last_name: string }
          | null
          | undefined;
        return (
          <article key={role.id} className="card-soft p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              {role.title}
            </p>
            <p className="mt-2 font-display text-lg">
              {holder ? `${holder.first_name} ${holder.last_name}` : "Poste vacant"}
            </p>
          </article>
        );
      })}
      {!roles?.length ? (
        <p className="text-sm text-muted-foreground">Aucun poste défini pour le moment.</p>
      ) : null}
    </div>
  );
}

function PresidentAvailability() {
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const unavailable = Boolean(me?.presidentUnavailable);

  async function toggle() {
    try {
      await setPresidentUnavailable({ data: { unavailable: !unavailable } });
      toast.success(
        unavailable
          ? "Vous êtes de nouveau disponible."
          : "Le Vice-Président peut désormais valider à votre place.",
      );
      queryClient.invalidateQueries({ queryKey: ["me"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action impossible.");
    }
  }

  return (
    <Button variant={unavailable ? "default" : "outline"} className="rounded-full" onClick={toggle}>
      {unavailable ? "Je redeviens disponible" : "Me déclarer indisponible"}
    </Button>
  );
}

function BoardDiscussions({ memberId }: { memberId: string }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  const { data: messages } = useQuery({
    queryKey: ["messages", "board"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, title, body, created_at, author_id")
        .eq("scope", "board")
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      const { data: members } = await supabase.from("members").select("id, first_name, last_name");
      const byId = new Map((members ?? []).map((m) => [m.id, `${m.first_name} ${m.last_name}`]));
      return (data ?? []).map((m) => ({
        ...m,
        author: (m.author_id ? byId.get(m.author_id) : null) ?? "Membre du Bureau",
      }));
    },
  });

  async function post(title: string, body: string) {
    setBusy(true);
    const { error } = await supabase
      .from("messages")
      .insert({ scope: "board", title, body, author_id: memberId });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return false;
    }
    toast.success("Message publié dans l'espace du Bureau.");
    queryClient.invalidateQueries({ queryKey: ["messages", "board"] });
    return true;
  }

  async function repost(messageId: string) {
    try {
      await repostToPublic({ data: { messageId } });
      toast.success("Message relayé à toute la famille.");
      queryClient.invalidateQueries({ queryKey: ["messages", "public"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action impossible.");
    }
  }

  return (
    <div>
      <MessageComposer onSubmit={post} busy={busy} label="Message interne au Bureau" />
      <MessageFeed
        empty="Aucune discussion interne pour le moment."
        messages={(messages ?? []).map((m) => ({
          id: m.id,
          title: m.title,
          body: m.body,
          author: m.author,
          date: formatDate(m.created_at, true),
        }))}
        renderAction={(m) => (
          <Button variant="ghost" className="rounded-full text-xs" onClick={() => repost(m.id)}>
            Relayer à la famille
          </Button>
        )}
      />
    </div>
  );
}

type ArchiveDocument = {
  id: string;
  name: string;
  doc_type: string;
  created_at: string;
  author_name: string;
  deletion_requested_by: string | null;
  deletion_requested_name: string | null;
};

function Archive({ roleCode }: { roleCode: string }) {
  const queryClient = useQueryClient();
  const canDelete = roleCode === "president" || roleCode === "auditor";
  const [name, setName] = useState("");
  const [docType, setDocType] = useState<(typeof DOC_TYPES)[number]["value"]>("minutes");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: documents } = useQuery({
    queryKey: ["documents"],
    queryFn: () => listDocuments() as Promise<ArchiveDocument[]>,
  });

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      const path = `${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await supabase.storage.from("archives").upload(path, file);
      if (error) throw new Error(error.message);
      await addDocument({ data: { name: name || file.name, docType, storagePath: path } });
      toast.success("Document ajouté à l'archive.");
      setName("");
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Envoi impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function open(documentId: string) {
    try {
      const { url } = await getDocumentUrl({ data: { documentId } });
      if (url) window.open(url, "_blank", "noopener");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Lecture impossible.");
    }
  }

  async function requestDeletion(documentId: string) {
    try {
      await requestDocumentDeletion({ data: { documentId } });
      toast.success("Demande enregistrée — une seconde validation est requise.");
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action impossible.");
    }
  }

  async function confirmDeletion(documentId: string) {
    try {
      await confirmDocumentDeletion({ data: { documentId } });
      toast.success("Document supprimé après double validation.");
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Suppression impossible.");
    }
  }

  return (
    <div>
      <form onSubmit={upload} className="card-soft mb-6 grid gap-3 p-5 sm:grid-cols-4">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="dn">Nom du document</Label>
          <Input id="dn" value={name} onChange={(e) => setName(e.target.value)} placeholder="PV de l'assemblée…" />
        </div>
        <div className="space-y-1.5">
          <Label>Type</Label>
          <Select value={docType} onValueChange={(v) => setDocType(v as typeof docType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DOC_TYPES.map((t) => (
                <SelectItem key={t.value} value={t.value}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="df">Fichier</Label>
          <Input
            id="df"
            type="file"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            required
          />
        </div>
        <div className="sm:col-span-4">
          <Button type="submit" className="rounded-full" disabled={busy || !file}>
            Ajouter à l'archive
          </Button>
        </div>
      </form>

      <div className="space-y-3">
        {(documents ?? []).map((doc) => (
          <article
            key={doc.id}
            className="card-soft flex flex-wrap items-center justify-between gap-3 p-5"
          >
            <div>
              <p className="font-display text-lg">{doc.name}</p>
              <p className="text-xs text-muted-foreground">
                {DOC_TYPES.find((t) => t.value === doc.doc_type)?.label ?? doc.doc_type} · déposé
                par {doc.author_name} le {formatDate(doc.created_at)}
              </p>
              {doc.deletion_requested_name ? (
                <p className="mt-1 text-xs text-warning-foreground">
                  Suppression demandée par {doc.deletion_requested_name} — seconde validation
                  requise par une autre personne habilitée.
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="rounded-full" onClick={() => open(doc.id)}>
                Consulter
              </Button>
              {canDelete ? (
                doc.deletion_requested_by ? (
                  <Button
                    variant="destructive"
                    className="rounded-full"
                    onClick={() => confirmDeletion(doc.id)}
                  >
                    Confirmer la suppression
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    className="rounded-full"
                    onClick={() => requestDeletion(doc.id)}
                  >
                    Demander la suppression
                  </Button>
                )
              ) : null}
            </div>
          </article>
        ))}
        {!documents?.length ? (
          <p className="text-sm text-muted-foreground">L'archive est encore vide.</p>
        ) : null}
      </div>
    </div>
  );
}
