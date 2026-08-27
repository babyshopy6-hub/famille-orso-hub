import { createFileRoute, Link } from "@tanstack/react-router";
import { HeartHandshake, Lock, Users } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Famille Orso — l'espace privé de la famille" },
      {
        name: "description",
        content:
          "Famille Orso réunit toutes les sous-familles : annuaire, événements, cotisations, discussions et espace du Bureau. Accès sur invitation uniquement.",
      },
      { property: "og:title", content: "Famille Orso" },
      {
        property: "og:description",
        content: "L'espace privé qui réunit toutes les sous-familles Orso.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-6 py-16 text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-1.5 text-xs font-semibold text-secondary-foreground">
          <Lock className="size-3.5" /> Espace privé, sur invitation
        </span>
        <h1 className="mt-6 font-display text-5xl leading-tight text-foreground sm:text-6xl">
          Famille Orso
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          Un seul endroit pour se retrouver : l'annuaire des sous-familles, les événements, les
          cotisations, les nouvelles de chacun — et l'espace de travail du Bureau.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/auth"
            className="rounded-full bg-primary px-7 py-3 text-sm font-semibold text-primary-foreground shadow-soft transition-colors hover:bg-primary/90"
          >
            Se connecter
          </Link>
          <Link
            to="/activation"
            className="rounded-full border border-border bg-card px-7 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
          >
            J'ai reçu une invitation
          </Link>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: Users,
              title: "Toutes les sous-familles",
              text: "Un annuaire clair pour savoir qui est qui, même quand on ne s'est jamais rencontrés.",
            },
            {
              icon: HeartHandshake,
              title: "La vie de la famille",
              text: "Événements, annonces et cotisations suivis simplement, sans paperasse.",
            },
            {
              icon: Lock,
              title: "Rien de public",
              text: "Aucune inscription libre : on entre uniquement par invitation d'un chef de sous-famille.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="card-soft p-6 text-left">
              <Icon className="size-5 text-primary" />
              <h2 className="mt-3 font-display text-lg">{title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
