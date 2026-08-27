import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, Clock, MapPin, Sparkles, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { formatDate, isUpcoming, useMe } from "@/lib/orso";
import { cancelEvent, createEvent } from "@/lib/orso.functions";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/evenements")({
  head: () => ({
    meta: [
      { title: "Événements de la famille — Famille Orso" },
      {
        name: "description",
        content:
          "Assemblées, réunions et fêtes de la famille Orso : dates, lieux et réponses de présence de chaque membre.",
      },
      { property: "og:title", content: "Événements de la famille — Famille Orso" },
      { property: "og:description", content: "Le calendrier des retrouvailles familiales." },
    ],
  }),
  component: Evenements,
});

const RSVP_LABEL: Record<string, string> = {
  yes: "Présent",
  no: "Absent",
  maybe: "Peut-être",
};

const COVERS = [
  "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=70",
  "https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=70",
  "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=70",
  "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=70",
  "https://images.unsplash.com/photo-1543269865-cbf427effbad?auto=format&fit=crop&w=1200&q=70",
  "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1200&q=70",
];

function coverFor(id: string) {
  let sum = 0;
  for (const ch of id) sum += ch.charCodeAt(0);
  return COVERS[sum % COVERS.length];
}

function longDate(value: string) {
  return new Date(value).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function hourOf(value: string) {
  return new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}


function Evenements() {
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const canOrganize = me?.roleCode === "organization_secretary";

  const { data } = useQuery({
    queryKey: ["events"],
    queryFn: async () => {
      const [events, rsvps, members] = await Promise.all([
        supabase.from("events").select("*").order("starts_at", { ascending: true }),
        supabase.from("event_rsvps").select("event_id, member_id, response"),
        supabase.from("members").select("id, first_name, last_name"),
      ]);
      return {
        events: events.data ?? [],
        rsvps: rsvps.data ?? [],
        names: new Map(
          (members.data ?? []).map((m) => [m.id, `${m.first_name} ${m.last_name}`]),
        ),
      };
    },
  });

  async function respond(eventId: string, response: "yes" | "no" | "maybe") {
    if (!me?.memberId) return;
    const { error } = await supabase
      .from("event_rsvps")
      .upsert(
        { event_id: eventId, member_id: me.memberId, response },
        { onConflict: "event_id,member_id" },
      );
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Réponse enregistrée.");
    queryClient.invalidateQueries({ queryKey: ["events"] });
  }

  async function cancel(eventId: string) {
    if (!window.confirm("Annuler cet événement ?")) return;
    try {
      await cancelEvent({ data: { eventId } });
      toast.success("Événement annulé.");
      queryClient.invalidateQueries({ queryKey: ["events"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Annulation impossible.");
    }
  }

  const upcoming = (data?.events ?? []).filter((e) => isUpcoming(e.starts_at));
  const past = (data?.events ?? []).filter((e) => !isUpcoming(e.starts_at)).reverse();

  return (
    <div>
      <PageHeader
        title="Événements"
        subtitle="Assemblées, réunions de Bureau et fêtes de famille"
        {...(canOrganize ? { action: <CreateEventDialog /> } : {})}
      />

      <section className="mb-10">
        <h2 className="mb-3 font-display text-xl">À venir</h2>
        {upcoming.length ? (
          <div className="grid gap-6 lg:grid-cols-2">
            {upcoming.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                rsvps={(data?.rsvps ?? []).filter((r) => r.event_id === event.id)}
                names={data?.names ?? new Map()}
                myResponse={
                  (data?.rsvps ?? []).find(
                    (r) => r.event_id === event.id && r.member_id === me?.memberId,
                  )?.response ?? null
                }
                onRespond={respond}
                {...(canOrganize || me?.roleCode === "president" ? { onCancel: cancel } : {})}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Aucun événement prévu pour l'instant.</p>
        )}
      </section>

      {past.length ? (
        <section>
          <h2 className="mb-3 font-display text-xl">Passés</h2>
          <ul className="space-y-2">
            {past.map((e) => (
              <li
                key={e.id}
                className="flex flex-wrap justify-between gap-2 rounded-2xl bg-muted px-4 py-3 text-sm"
              >
                <span>{e.title}</span>
                <span className="text-muted-foreground">{formatDate(e.starts_at, true)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function EventCard({
  event,
  rsvps,
  names,
  myResponse,
  onRespond,
  onCancel,
}: {
  event: {
    id: string;
    title: string;
    description: string | null;
    location: string | null;
    starts_at: string;
    cancelled: boolean;
  };
  rsvps: { member_id: string; response: string }[];
  names: Map<string, string>;
  myResponse: string | null;
  onRespond: (eventId: string, response: "yes" | "no" | "maybe") => void;
  onCancel?: (eventId: string) => void;
}) {
  const counts = {
    yes: rsvps.filter((r) => r.response === "yes").length,
    maybe: rsvps.filter((r) => r.response === "maybe").length,
    no: rsvps.filter((r) => r.response === "no").length,
  };

  return (
    <article className={`card-soft p-6 ${event.cancelled ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl">{event.title}</h3>
          <p className="text-sm text-muted-foreground">
            {formatDate(event.starts_at, true)}
            {event.location ? ` · ${event.location}` : ""}
          </p>
        </div>
        {event.cancelled ? (
          <span className="rounded-full bg-destructive/15 px-3 py-1 text-xs font-semibold text-destructive">
            Annulé
          </span>
        ) : onCancel ? (
          <Button variant="ghost" className="rounded-full" onClick={() => onCancel(event.id)}>
            Annuler
          </Button>
        ) : null}
      </div>

      {event.description ? (
        <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{event.description}</p>
      ) : null}

      {!event.cancelled ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {(["yes", "maybe", "no"] as const).map((value) => (
            <Button
              key={value}
              variant={myResponse === value ? "default" : "outline"}
              className="rounded-full"
              onClick={() => onRespond(event.id, value)}
            >
              {RSVP_LABEL[value]}
            </Button>
          ))}
        </div>
      ) : null}

      <p className="mt-4 text-xs text-muted-foreground">
        {counts.yes} présent(s) · {counts.maybe} peut-être · {counts.no} absent(s)
      </p>
      {rsvps.length ? (
        <p className="mt-1 text-xs text-muted-foreground">
          {rsvps
            .filter((r) => r.response === "yes")
            .map((r) => names.get(r.member_id) ?? "Membre")
            .join(", ")}
        </p>
      ) : null}
    </article>
  );
}

function CreateEventDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", location: "", startsAt: "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createEvent({
        data: {
          title: form.title,
          description: form.description || null,
          location: form.location || null,
          startsAt: form.startsAt,
        },
      });
      toast.success("Événement créé et annoncé à la famille.");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["events"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Création impossible.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="rounded-full">Créer un événement</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouvel événement</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="et">Titre</Label>
            <Input
              id="et"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ed">Description</Label>
            <Textarea
              id="ed"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="el">Lieu</Label>
            <Input
              id="el"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="es">Date et heure</Label>
            <Input
              id="es"
              type="datetime-local"
              value={form.startsAt}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              required
            />
          </div>
          <Button type="submit" className="w-full rounded-full">
            Publier l'événement
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
