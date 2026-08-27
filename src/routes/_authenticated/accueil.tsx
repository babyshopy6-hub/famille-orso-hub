import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarHeart,
  Coins,
  FolderArchive,
  Home,
  MessagesSquare,
  ShieldCheck,
  Users,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatMoney, useMe } from "@/lib/orso";
import { PageHeader } from "@/components/AppShell";
import { InviteMemberDialog } from "@/components/InviteMemberDialog";

export const Route = createFileRoute("/_authenticated/accueil")({
  head: () => ({
    meta: [
      { title: "Accueil — Famille Orso" },
      {
        name: "description",
        content:
          "Les prochains rendez-vous de la famille, les dernières annonces et l'état des cotisations de votre sous-famille.",
      },
      { property: "og:title", content: "Accueil — Famille Orso" },
      { property: "og:description", content: "Le tableau de bord de la famille Orso." },
    ],
  }),
  component: Accueil,
});

const QUICK = [
  { to: "/annuaire", label: "Annuaire", icon: Users, text: "Qui est qui dans la famille" },
  { to: "/cotisations", label: "Cotisations", icon: Coins, text: "Campagnes et paiements" },
  {
    to: "/discussions",
    label: "Discussions",
    icon: MessagesSquare,
    text: "Le fil de toute la famille",
  },
  { to: "/evenements", label: "Événements", icon: CalendarHeart, text: "Les rendez-vous à venir" },
] as const;

function Accueil() {
  const { data: me } = useMe();

  const { data: stats } = useQuery({
    queryKey: ["dashboard-stats"],
    enabled: Boolean(me),
    queryFn: async () => {
      const [members, families, documents] = await Promise.all([
        supabase.from("members").select("id", { count: "exact", head: true }),
        supabase.from("sub_families").select("id", { count: "exact", head: true }),
        supabase.from("documents").select("id", { count: "exact", head: true }),
      ]);
      return {
        members: members.count ?? 0,
        families: families.count ?? 0,
        documents: documents.count ?? 0,
      };
    },
  });

  const { data } = useQuery({
    queryKey: ["dashboard", me?.subFamilyId],
    enabled: Boolean(me),
    queryFn: async () => {
      const nowIso = new Date().toISOString();
      const [events, messages, campaigns, payments] = await Promise.all([
        supabase
          .from("events")
          .select("id, title, starts_at, location, cancelled")
          .gte("starts_at", nowIso)
          .order("starts_at")
          .limit(4),
        supabase
          .from("messages")
          .select("id, title, body, created_at, scope")
          .eq("scope", "public")
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("dues_campaigns")
          .select("id, title, status, end_date, adult_amount, child_amount")
          .eq("status", "approved")
          .gte("end_date", nowIso.slice(0, 10)),
        supabase.from("payments").select("campaign_id, sub_family_id"),
      ]);
      const paidKeys = new Set(
        (payments.data ?? []).map((p) => `${p.campaign_id}:${p.sub_family_id}`),
      );
      const unpaid = (campaigns.data ?? []).filter(
        (c) => !paidKeys.has(`${c.id}:${me?.subFamilyId}`),
      );
      return { events: events.data ?? [], messages: messages.data ?? [], unpaid };
    },
  });

  return (
    <div>
      <PageHeader
        title={`Bonjour ${me?.firstName ?? ""}`}
        subtitle={
          me?.subFamilyName
            ? `${me.subFamilyName}${me.roleTitle ? ` · ${me.roleTitle}` : ""}`
            : undefined
        }
        action={me?.isHead ? <InviteMemberDialog /> : undefined}
      />

      <section className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {[
          { label: "Membres", value: stats?.members ?? 0, icon: Users },
          { label: "Sous-familles", value: stats?.families ?? 0, icon: Home },
          { label: "Documents archivés", value: stats?.documents ?? 0, icon: FolderArchive },
        ].map(({ label, value, icon: Icon }) => (
          <article key={label} className="card-soft flex items-center gap-3 p-4 sm:gap-4 sm:p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary sm:size-11">
              <Icon className="size-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="font-display text-xl leading-none sm:text-2xl">{value}</p>
              <p className="truncate text-xs text-muted-foreground">{label}</p>
            </div>
          </article>
        ))}
      </section>


      {data?.unpaid?.length ? (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning/15 p-4">
          <AlertCircle className="mt-0.5 size-5 text-warning-foreground" />
          <div className="text-sm">
            <p className="font-semibold">
              Cotisation en attente pour {me?.subFamilyName ?? "votre sous-famille"}
            </p>
            <p className="text-muted-foreground">
              {data.unpaid.map((c) => c.title).join(", ")} — aucun paiement enregistré à ce jour.
            </p>
          </div>
        </div>
      ) : null}

      <section className="mb-8">
        <h2 className="mb-3 font-display text-xl">Prochains rendez-vous</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(data?.events ?? []).map((event) => (
            <Link
              key={event.id}
              to="/evenements"
              className="card-soft block p-5 transition-shadow hover:shadow-lift"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                {formatDate(event.starts_at, true)}
              </p>
              <p className="mt-1 font-display text-lg">{event.title}</p>
              <p className="text-sm text-muted-foreground">{event.location ?? "Lieu à préciser"}</p>
              {event.cancelled ? (
                <span className="mt-2 inline-block rounded-full bg-destructive/15 px-3 py-0.5 text-xs font-semibold text-destructive">
                  Annulé
                </span>
              ) : null}
            </Link>
          ))}
          {!data?.events?.length ? (
            <p className="text-sm text-muted-foreground">Aucun événement prévu pour le moment.</p>
          ) : null}
        </div>
      </section>

      <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {QUICK.map(({ to, label, icon: Icon, text }) => (
          <Link key={to} to={to} className="card-soft p-5 transition-shadow hover:shadow-lift">
            <Icon className="size-5 text-primary" />
            <p className="mt-2 font-display text-lg">{label}</p>
            <p className="text-sm text-muted-foreground">{text}</p>
          </Link>
        ))}
      </section>

      {me?.roleCode ? (
        <Link
          to="/bureau"
          className="mb-8 flex items-center gap-4 rounded-3xl border border-board/40 bg-board-surface p-6 transition-shadow hover:shadow-lift"
        >
          <ShieldCheck className="size-8 text-board" />
          <div>
            <p className="font-display text-xl text-board">Espace du Bureau</p>
            <p className="text-sm text-muted-foreground">
              Accès restreint aux 8 offices — discussions internes, archives et validations.
            </p>
          </div>
        </Link>
      ) : null}

      <section>
        <h2 className="mb-3 font-display text-xl">Dernières annonces</h2>
        <div className="space-y-3">
          {(data?.messages ?? []).map((message) => (
            <article key={message.id} className="card-soft p-5">
              <p className="text-xs text-muted-foreground">{formatDate(message.created_at)}</p>
              {message.title ? (
                <h3 className="mt-1 font-display text-lg">{message.title}</h3>
              ) : null}
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                {message.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      {data?.unpaid?.length ? (
        <p className="mt-6 text-xs text-muted-foreground">
          Montants en cours :{" "}
          {data.unpaid
            .map(
              (c) =>
                `${c.title} — adultes ${formatMoney(c.adult_amount)}, enfants ${formatMoney(c.child_amount)}`,
            )
            .join(" · ")}
        </p>
      ) : null}
    </div>
  );
}
