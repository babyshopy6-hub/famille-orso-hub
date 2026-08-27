import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { bootstrapFirstAccount } from "@/lib/orso.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Connexion — Famille Orso" },
      {
        name: "description",
        content:
          "Connectez-vous à l'espace privé de la famille Orso. L'accès se fait uniquement par invitation d'un chef de sous-famille.",
      },
      { property: "og:title", content: "Connexion — Famille Orso" },
      { property: "og:description", content: "Espace privé de la famille Orso." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [showBootstrap, setShowBootstrap] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      toast.error("Connexion impossible : identifiants incorrects.");
      return;
    }
    navigate({ to: "/accueil" });
  }

  async function bootstrap() {
    if (!email || password.length < 8) {
      toast.error("Renseignez un e-mail et un mot de passe d'au moins 8 caractères.");
      return;
    }
    setBusy(true);
    try {
      await bootstrapFirstAccount({ data: { email, password } });
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      toast.success("Compte Président initialisé. Bienvenue !");
      navigate({ to: "/accueil" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Initialisation impossible.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!email) {
      toast.error("Indiquez d'abord votre e-mail.");
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) toast.error(error.message);
    else toast.success("Si ce compte existe, un e-mail de réinitialisation vient de partir.");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="font-display text-4xl text-primary">Famille Orso</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Content de vous revoir. Connectez-vous pour retrouver la famille.
          </p>
        </div>

        <form onSubmit={signIn} className="card-soft space-y-4 p-7">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail ou téléphone</Label>
            <Input
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="prenom.nom@famille-orso.fr"
              autoComplete="username"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Mot de passe</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>
          <Button type="submit" className="w-full rounded-full" disabled={busy}>
            Se connecter
          </Button>
          <button
            type="button"
            onClick={resetPassword}
            className="w-full text-center text-xs font-semibold text-muted-foreground hover:text-primary"
          >
            Mot de passe oublié ?
          </button>
        </form>

        <div className="card-soft mt-5 p-6 text-sm">
          <p className="font-semibold">Pas encore de compte ?</p>
          <p className="mt-1 text-muted-foreground">
            Il n'y a pas d'inscription libre. Demandez une invitation à votre chef de sous-famille,
            puis ouvrez le lien reçu.
          </p>
          <Link
            to="/activation"
            className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
          >
            J'ai un lien d'invitation →
          </Link>
        </div>

        <div className="mt-5 text-center">
          <button
            onClick={() => setShowBootstrap((v) => !v)}
            className="text-xs text-muted-foreground hover:text-primary"
          >
            Première mise en service de l'espace ?
          </button>
          {showBootstrap ? (
            <div className="card-soft mt-3 p-5 text-left text-sm">
              <p className="text-muted-foreground">
                Cette étape n'est possible qu'une seule fois : elle crée le compte du Président à
                partir de l'e-mail et du mot de passe saisis ci-dessus.
              </p>
              <Button
                variant="secondary"
                className="mt-3 w-full rounded-full"
                onClick={bootstrap}
                disabled={busy}
              >
                Initialiser le compte Président
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
