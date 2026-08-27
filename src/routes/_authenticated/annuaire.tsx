import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { age, useMe } from "@/lib/orso";
import { PageHeader } from "@/components/AppShell";
import { InviteMemberDialog } from "@/components/InviteMemberDialog";
import { MemberAvatar } from "@/components/MemberAvatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/annuaire")({
  head: () => ({
    meta: [
      { title: "Annuaire des membres — Famille Orso" },
      {
        name: "description",
        content:
          "L'annuaire de la famille Orso, classé par sous-famille : profils, âge, statut adulte ou enfant et office au Bureau.",
      },
      { property: "og:title", content: "Annuaire des membres — Famille Orso" },
      { property: "og:description", content: "Qui est qui dans la famille Orso." },
    ],
  }),
  component: Annuaire,
});

function Annuaire() {
  const { data: me } = useMe();
  const [search, setSearch] = useState("");
  const [family, setFamily] = useState("all");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [ageRange, setAgeRange] = useState("all");

  const { data } = useQuery({
    queryKey: ["directory"],
    queryFn: async () => {
      const [members, families, assignments] = await Promise.all([
        supabase
          .from("members")
          .select("id, first_name, last_name, email, phone, birth_date, is_sub_family_head, status, sub_family_id, avatar_url")
          .order("last_name"),
        supabase.from("sub_families").select("id, name").order("name"),
        supabase
          .from("board_assignments")
          .select("member_id, active, board_roles(code, title)")
          .eq("active", true),
      ]);
      return {
        members: members.data ?? [],
        families: families.data ?? [],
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
    return (data?.members ?? []).filter((m) => {
      const a = age(m.birth_date);
      const roleTitle = data?.roles.get(m.id)?.title ?? null;
      if (search && !`${m.first_name} ${m.last_name}`.toLowerCase().includes(search.toLowerCase()))
        return false;
      if (family !== "all" && m.sub_family_id !== family) return false;
      if (role === "board" && !roleTitle) return false;
      if (role === "head" && !m.is_sub_family_head) return false;
      if (role === "none" && (roleTitle || m.is_sub_family_head)) return false;
      if (status !== "all" && m.status !== status) return false;
      if (ageRange === "child" && !(a !== null && a < 18)) return false;
      if (ageRange === "adult" && !(a !== null && a >= 18 && a < 60)) return false;
      if (ageRange === "senior" && !(a !== null && a >= 60)) return false;
      return true;
    });
  }, [data, search, family, role, status, ageRange]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const m of filtered) {
      const key = m.sub_family_id ?? "none";
      map.set(key, [...(map.get(key) ?? []), m]);
    }
    return map;
  }, [filtered]);

  return (
    <div>
      <PageHeader
        title="Annuaire de la famille"
        subtitle={`${filtered.length} membre(s) affiché(s)`}
        {...(me?.isHead ? { action: <InviteMemberDialog /> } : {})}
      />

      <div className="card-soft mb-6 grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-1.5">
          <Label htmlFor="q">Nom</Label>
          <Input id="q" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher…" />
        </div>
        <FilterSelect
          label="Sous-famille"
          value={family}
          onChange={setFamily}
          options={[
            { value: "all", label: "Toutes" },
            ...(data?.families ?? []).map((f) => ({ value: f.id, label: f.name })),
          ]}
        />
        <FilterSelect
          label="Rôle"
          value={role}
          onChange={setRole}
          options={[
            { value: "all", label: "Tous" },
            { value: "board", label: "Membres du Bureau" },
            { value: "head", label: "Chefs de sous-famille" },
            { value: "none", label: "Sans rôle" },
          ]}
        />
        <FilterSelect
          label="Tranche d'âge"
          value={ageRange}
          onChange={setAgeRange}
          options={[
            { value: "all", label: "Tous les âges" },
            { value: "child", label: "Enfants (-18)" },
            { value: "adult", label: "Adultes (18-59)" },
            { value: "senior", label: "Aînés (60+)" },
          ]}
        />
        <FilterSelect
          label="Compte"
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "Tous" },
            { value: "active", label: "Actif" },
            { value: "invited", label: "Invité" },
          ]}
        />
      </div>

      <div className="space-y-8">
        {(data?.families ?? [])
          .filter((f) => grouped.has(f.id))
          .map((f) => (
            <section key={f.id}>
              <h2 className="mb-3 font-display text-xl">{f.name}</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {(grouped.get(f.id) ?? []).map((m) => {
                  const a = age(m.birth_date);
                  const boardRole = data?.roles.get(m.id);
                  return (
                    <article key={m.id} className="card-soft p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3">
                          <MemberAvatar
                            path={m.avatar_url}
                            firstName={m.first_name}
                            lastName={m.last_name}
                          />
                          <div>
                          <p className="font-display text-lg">
                            {m.first_name} {m.last_name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {a !== null ? `${a} ans · ${a >= 18 ? "Adulte" : "Enfant"}` : "Âge non renseigné"}
                          </p>
                          </div>
                        </div>
                        {m.status === "invited" ? (
                          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                            Invité
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {boardRole ? (
                          <span className="rounded-full bg-board-surface px-3 py-0.5 text-xs font-semibold text-board">
                            {boardRole.title}
                          </span>
                        ) : null}
                        {m.is_sub_family_head ? (
                          <span className="rounded-full bg-accent/30 px-3 py-0.5 text-xs font-semibold text-accent-foreground">
                            Chef de sous-famille
                          </span>
                        ) : null}
                      </div>
                      {m.email ? (
                        <p className="mt-3 text-xs text-muted-foreground">{m.email}</p>
                      ) : null}
                      {m.phone ? <p className="text-xs text-muted-foreground">{m.phone}</p> : null}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
