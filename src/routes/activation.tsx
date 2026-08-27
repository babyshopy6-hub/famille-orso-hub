import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import { activateInvitation, checkInvitation } from "@/lib/orso.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/activation")({
  validateSearch: z.object({ token: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Activer mon compte — Famille Orso" },
      {
        name: "description",
        content:
          "Activez votre compte Famille Orso à partir du lien d'invitation reçu de votre chef de sous-famille.",
      },
      { property: "og:title", content: "Activer mon compte — Famille Orso" },
      {
        property: "og:description",
        content: "Bienvenue dans la famille : choisissez votre mot de passe.",
      },
    ],
  }),
  component: ActivationPage,
});

function ActivationPage() {
  const { token } = Route.useSearch();
  const navigate = useNavigate();
  const [manualToken, setManualToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const activeToken = token ?? "";
  const { data: check, isLoading } = useQuery({
    queryKey: ["invitation", activeToken],
    enabled: activeToken.length > 10,
    queryFn: () => checkInvitation({ data: { token: activeToken } }),
  });

  async function activate(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("8 caractères minimum pour le mot de passe.");
      return;
    }
    if (password !== confirm) {
      toast.error("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setBusy(true);
    try {
      const { email } = await activateInvitation({ data: { token: activeToken, password } });
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      toast.success("Votre compte est activé. Bienvenue !");
      navigate({ to: "/accueil" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Activation impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        {!activeToken ? (
          <div className="card-soft p-7">
            <h1 className="font-display text-2xl">Activer mon compte</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Collez ici le code figurant dans le lien d'invitation reçu de votre chef de
              sous-famille.
            </p>
            <div className="mt-4 space-y-1.5">
              <Label htmlFor="token">Code d'invitation</Label>
              <Input
                id="token"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value.trim())}
              />
            </div>
            <Button
              className="mt-4 w-full rounded-full"
              onClick={() => navigate({ to: "/activation", search: { token: manualToken } })}
            >
              Continuer
            </Button>
            <Link
              to="/auth"
              className="mt-4 block text-center text-xs font-semibold text-muted-foreground hover:text-primary"
            >
              Retour à la connexion
            </Link>
          </div>
        ) : isLoading ? (
          <div className="card-soft p-7 text-center text-sm text-muted-foreground">
            Vérification du lien…
          </div>
        ) : check?.status === "valid" ? (
          <form onSubmit={activate} className="card-soft space-y-4 p-7">
            <div>
              <h1 className="font-display text-2xl">
                Bienvenue dans la Famille Orso, {check.firstName}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Dernière étape : choisissez votre mot de passe personnel.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw">Mot de passe</Label>
              <Input
                id="pw"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw2">Confirmation</Label>
              <Input
                id="pw2"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
            <Button type="submit" className="w-full rounded-full" disabled={busy}>
              Activer mon compte
            </Button>
          </form>
        ) : (
          <div className="card-soft p-7 text-center">
            <h1 className="font-display text-2xl">
              {check?.status === "expired" ? "Ce lien a expiré" : "Lien invalide"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {check?.status === "used"
                ? "Ce lien d'invitation a déjà servi. Connectez-vous simplement avec votre mot de passe."
                : "Les invitations sont valables 7 jours. Demandez un nouveau lien à votre chef de sous-famille : il peut le régénérer en un clic."}
            </p>
            <Link
              to="/auth"
              className="mt-5 inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              Retour à la connexion
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
