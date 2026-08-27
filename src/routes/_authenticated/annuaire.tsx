import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MoreVertical, Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { age, useMe } from "@/lib/orso";
import { InviteMemberDialog } from "@/components/InviteMemberDialog";
import { MemberAvatar } from "@/components/MemberAvatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/annuaire")({
  head: () => ({
    meta: [
      { title: "Membres — Famille Orso" },
      {
        name: "description",
        content:
          "La liste des membres de la famille Orso : profils, sous-familles et postes au Bureau.",
      },
      { property: "og:title", content: "Membres — Famille Orso" },
      { property: "og:description", content: "Qui est qui dans la famille Orso." },
    ],
  }),
  component: Annuaire,
});

type MemberRow = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  birth_date: string | null;
  is_sub_family_head: boolean;
  status: string;
  sub_family_id: string | null;
  avatar_url: string | null;
};

function Annuaire() {
  const { data: me } = useMe();
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selected, setSelected] = useState<MemberRow | null>(null);

  const { data } = useQuery({
    queryKey: ["directory"],
    queryFn: async () => {
      const [members, families, assignments] = await Promise.all([
        supabase
          .from("members")
          .select(
            "id, first_name, last_name, email, phone, birth_date, is_sub_family_head, status, sub_family_id, avatar_url",
          )
          .order("first_name"),
        supabase.from("sub_families").select("id, name").order("name"),
        supabase
          .from("board_assignments")
          .select("member_id, active, board_roles(code, title)")
          .eq("active", true),
      ]);
      return {
        members: (members.data ?? []) as MemberRow[],
        families: new Map((families.data ?? []).map((f) => [f.id, f.name])),
        roles: new Map(
          (assignments.data ?? []).map((a) => [
            a.member_id,
            a.board_roles as unknown as { code: string; title: string },
          ]),
        ),
      };
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data?.members ?? [];
    return (data?.members ?? []).filter((m) => {
      const familyName = m.sub_family_id ? (data?.families.get(m.sub_family_id) ?? "") : "";
      return `${m.first_name} ${m.last_name} ${familyName}`.toLowerCase().includes(q);
    });
  }, [data, search]);

  return (
    <div className="-mx-4 -mt-5 sm:-mt-6 lg:-mx-8">
      {/* En-tête fixe */}
      <div className="sticky top-12 z-30 border-b border-border bg-card">
        <div className="flex h-14 items-center gap-1 px-4 lg:px-8">
          <h1 className="font-display text-xl font-bold">Membres</h1>
          <div className="ml-auto flex items-center">
            <button
              aria-label="Rechercher"
              onClick={() => setSearchOpen((v) => !v)}
              className="rounded-full p-2.5 text-muted-foreground transition-colors hover:bg-muted"
            >
              <Search className="size-5" />
            </button>
            <button
              aria-label="Options"
              className="rounded-full p-2.5 text-muted-foreground transition-colors hover:bg-muted"
            >
              <MoreVertical className="size-5" />
            </button>
          </div>
        </div>
        {searchOpen ? (
          <div className="px-4 pb-3 lg:px-8">
            <div className="flex items-center gap-2 rounded-full bg-muted px-4 py-2.5">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un membre ou une sous-famille…"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              {search ? (
                <button aria-label="Effacer" onClick={() => setSearch("")}>
                  <X className="size-4 text-muted-foreground" />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* Liste des membres */}
      <div className="bg-card">
        {filtered.map((m, i) => {
          const boardRole = data?.roles.get(m.id);
          const familyName = m.sub_family_id ? data?.families.get(m.sub_family_id) : null;
          return (
            <button
              key={m.id}
              onClick={() => setSelected(m)}
              className={cn(
                "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 lg:px-8",
                i > 0 && "border-t border-border/60",
              )}
            >
              <MemberAvatar
                path={m.avatar_url}
                firstName={m.first_name}
                lastName={m.last_name}
                className="size-12 border-0 bg-forest-surface text-forest"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.95rem] font-bold text-foreground">
                  {m.first_name} {m.last_name}
                </span>
                <span className="block truncate text-sm text-muted-foreground">
                  {boardRole?.title ?? familyName ?? "Membre de la famille"}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                {boardRole ? (
                  <span className="rounded-full bg-board-surface px-2.5 py-0.5 text-[0.68rem] font-bold text-board">
                    {boardRole.title}
                  </span>
                ) : null}
                {m.is_sub_family_head ? (
                  <span className="rounded-full bg-forest-surface px-2.5 py-0.5 text-[0.68rem] font-bold text-forest">
                    Chef de sous-famille
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
        {filtered.length === 0 ? (
          <p className="px-4 py-16 text-center text-sm text-muted-foreground">
            Aucun membre ne correspond à votre recherche.
          </p>
        ) : null}
      </div>

      {/* FAB — visible pour les chefs de sous-famille */}
      {me?.isHead ? (
        <InviteMemberDialog
          trigger={
            <button
              aria-label="Inviter un membre"
              className="fixed bottom-20 right-4 z-40 grid size-14 place-items-center rounded-full bg-forest text-forest-foreground shadow-lg transition-transform hover:scale-105 active:scale-95 lg:bottom-8 lg:right-8"
            >
              <Plus className="size-6" strokeWidth={2.5} />
            </button>
          }
        />
      ) : null}

      {/* Fiche détaillée */}
      <MemberDetail
        member={selected}
        roleTitle={selected ? (data?.roles.get(selected.id)?.title ?? null) : null}
        familyName={
          selected?.sub_family_id ? (data?.families.get(selected.sub_family_id) ?? null) : null
        }
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function MemberDetail({
  member,
  roleTitle,
  familyName,
  onClose,
}: {
  member: MemberRow | null;
  roleTitle: string | null;
  familyName: string | null;
  onClose: () => void;
}) {
  const a = member ? age(member.birth_date) : null;
  return (
    <Dialog open={Boolean(member)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        {member ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {member.first_name} {member.last_name}
              </DialogTitle>
            </DialogHeader>
            <div className="flex flex-col items-center gap-3 pt-2 text-center">
              <MemberAvatar
                path={member.avatar_url}
                firstName={member.first_name}
                lastName={member.last_name}
                className="size-24 border-0 bg-forest-surface text-2xl text-forest"
              />
              <div className="flex flex-wrap justify-center gap-2">
                {roleTitle ? (
                  <span className="rounded-full bg-board-surface px-3 py-1 text-xs font-bold text-board">
                    {roleTitle}
                  </span>
                ) : null}
                {member.is_sub_family_head ? (
                  <span className="rounded-full bg-forest-surface px-3 py-1 text-xs font-bold text-forest">
                    Chef de sous-famille
                  </span>
                ) : null}
                {member.status === "invited" ? (
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
                    Invité
                  </span>
                ) : null}
              </div>
              <dl className="w-full space-y-2 pt-2 text-left text-sm">
                {familyName ? (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Sous-famille</dt>
                    <dd className="font-semibold">{familyName}</dd>
                  </div>
                ) : null}
                {a !== null ? (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Âge</dt>
                    <dd className="font-semibold">
                      {a} ans ({a >= 18 ? "adulte" : "enfant"})
                    </dd>
                  </div>
                ) : null}
                {member.email ? (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">E-mail</dt>
                    <dd className="truncate font-semibold">{member.email}</dd>
                  </div>
                ) : null}
                {member.phone ? (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Téléphone</dt>
                    <dd className="font-semibold">{member.phone}</dd>
                  </div>
                ) : null}
              </dl>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
