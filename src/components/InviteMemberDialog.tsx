import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { UserPlus, Copy } from "lucide-react";

import { createInvitation } from "@/lib/orso.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function InviteMemberDialog({ trigger }: { trigger?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    birthDate: "",
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { token } = await createInvitation({
        data: {
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          phone: form.phone || null,
          birthDate: form.birthDate || null,
        },
      });
      setLink(`${window.location.origin}/activation?token=${token}`);
      toast.success("Invitation créée — valable 7 jours.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Invitation impossible.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setLink(null);
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button className="rounded-full">
            <UserPlus className="mr-1 size-4" /> Inviter un membre
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Inviter un membre de votre sous-famille</DialogTitle>
          <DialogDescription>
            Un lien d'activation unique, valable 7 jours, sera généré. Transmettez-le à la personne
            concernée.
          </DialogDescription>
        </DialogHeader>

        {link ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Lien d'invitation :</p>
            <div className="rounded-2xl bg-muted p-3 text-xs break-all">{link}</div>
            <Button
              variant="secondary"
              className="w-full rounded-full"
              onClick={() => {
                navigator.clipboard.writeText(link);
                toast.success("Lien copié.");
              }}
            >
              <Copy className="mr-1 size-4" /> Copier le lien
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fn">Prénom</Label>
                <Input
                  id="fn"
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ln">Nom</Label>
                <Input
                  id="ln"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="em">E-mail</Label>
              <Input
                id="em"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ph">Téléphone</Label>
                <Input
                  id="ph"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bd">Date de naissance</Label>
                <Input
                  id="bd"
                  type="date"
                  value={form.birthDate}
                  onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                />
              </div>
            </div>
            <Button type="submit" className="w-full rounded-full" disabled={busy}>
              Générer l'invitation
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
