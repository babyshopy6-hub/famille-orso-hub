import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatMoney, useMe } from "@/lib/orso";
import {
  closeDueCampaigns,
  createCampaign,
  decideCampaign,
  recordPayment,
} from "@/lib/orso.functions";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/cotisations")({
  head: () => ({
    meta: [
      { title: "Cotisations — Famille Orso" },
      {
        name: "description",
        content:
          "Campagnes de cotisation de la famille Orso : montants adultes et enfants, validation, suivi des paiements par sous-famille et rapport de clôture.",
      },
      { property: "og:title", content: "Cotisations — Famille Orso" },
      { property: "og:description", content: "Suivi des cotisations familiales." },
    ],
  }),
  component: Cotisations,
});

const STATUS_LABEL: Record<string, string> = {
  pending: "En attente de validation",
  approved: "Validée",
  rejected: "Rejetée",
};

function Cotisations() {
  const { data: me } = useMe();
  const queryClient = useQueryClient();
  const isTreasury = me?.roleCode === "treasurer" || me?.roleCode === "deputy_treasurer";
  const canDecide =
    me?.roleCode === "president" ||
    (me?.roleCode === "vice_president" && me.presidentUnavailable);

  useEffect(() => {
    if (!me) return;
    closeDueCampaigns()
      .then((r) => {
        if (r.closed > 0) queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      })
      .catch(() => undefined);
  }, [me, queryClient]);

  const { data } = useQuery({
    queryKey: ["campaigns"],
    queryFn: async () => {
      const [campaigns, payments, families] = await Promise.all([
        supabase.from("dues_campaigns").select("*").order("created_at", { ascending: false }),
        supabase.from("payments").select("*"),
        supabase.from("sub_families").select("id, name").order("name"),
      ]);
      return {
        campaigns: campaigns.data ?? [],
        payments: payments.data ?? [],
        families: families.data ?? [],
      };
    },
  });

  async function decide(campaignId: string, approve: boolean) {
    const comment = approve ? null : window.prompt("Motif du rejet ?");
    if (!approve && !comment) return;
    try {
      await decideCampaign({ data: { campaignId, approve, comment } });
      toast.success(approve ? "Campagne validée." : "Campagne rejetée.");
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action impossible.");
    }
  }

  return (
    <div>
      <PageHeader
        title="Cotisations"
        subtitle="Campagnes annuelles et exceptionnelles de la famille"
        {...(isTreasury ? { action: <CreateCampaignDialog /> } : {})}
      />

      <div className="space-y-6">
        {(data?.campaigns ?? []).map((campaign) => {
          const campaignPayments = (data?.payments ?? []).filter(
            (p) => p.campaign_id === campaign.id,
          );
          const paidIds = new Set(campaignPayments.map((p) => p.sub_family_id));
          const total = campaignPayments.reduce((s, p) => s + Number(p.amount), 0);
          const report = campaign.closing_report as {
            total_collected: number;
            up_to_date: string[];
            late: string[];
          } | null;
          return (
            <article key={campaign.id} className="card-soft p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl">{campaign.title}</h2>
                  <p className="text-sm text-muted-foreground">
                    {campaign.campaign_type === "annual" ? "Annuelle" : "Exceptionnelle"} · du{" "}
                    {formatDate(campaign.start_date)} au {formatDate(campaign.end_date)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    campaign.status === "approved"
                      ? "bg-success/15 text-success"
                      : campaign.status === "rejected"
                        ? "bg-destructive/15 text-destructive"
                        : "bg-warning/20 text-warning-foreground"
                  }`}
                >
                  {STATUS_LABEL[campaign.status]}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-6 text-sm">
                <span>
                  Adultes : <strong>{formatMoney(campaign.adult_amount)}</strong>
                </span>
                <span>
                  Enfants : <strong>{formatMoney(campaign.child_amount)}</strong>
                </span>
                <span>
                  Collecté : <strong>{formatMoney(total)}</strong>
                </span>
              </div>

              {campaign.rejection_comment ? (
                <p className="mt-3 rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">
                  Motif du rejet : {campaign.rejection_comment}
                </p>
              ) : null}

              {campaign.status === "pending" && canDecide ? (
                <div className="mt-4 flex gap-2">
                  <Button className="rounded-full" onClick={() => decide(campaign.id, true)}>
                    Approuver
                  </Button>
                  <Button
                    variant="outline"
                    className="rounded-full"
                    onClick={() => decide(campaign.id, false)}
                  >
                    Rejeter
                  </Button>
                </div>
              ) : null}

              {campaign.status === "approved" ? (
                <div className="mt-5">
                  <h3 className="mb-2 text-sm font-semibold">Paiements par sous-famille</h3>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {(data?.families ?? []).map((f) => {
                      const payment = campaignPayments.find((p) => p.sub_family_id === f.id);
                      return (
                        <li
                          key={f.id}
                          className="flex items-center justify-between rounded-2xl bg-muted px-4 py-2 text-sm"
                        >
                          <span>{f.name}</span>
                          {payment ? (
                            <span className="text-success">
                              {formatMoney(payment.amount)} · {formatDate(payment.paid_at)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Non réglé</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {isTreasury ? (
                    <RecordPaymentDialog
                      campaignId={campaign.id}
                      families={(data?.families ?? []).filter((f) => !paidIds.has(f.id))}
                    />
                  ) : null}
                </div>
              ) : null}

              {report ? (
                <div className="mt-5 rounded-2xl bg-secondary p-4 text-sm">
                  <p className="font-semibold">Rapport de clôture</p>
                  <p>Total collecté : {formatMoney(report.total_collected)}</p>
                  <p>À jour : {report.up_to_date.join(", ") || "aucune"}</p>
                  <p>En retard : {report.late.join(", ") || "aucune"}</p>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function CreateCampaignDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    campaignType: "annual" as "annual" | "exceptional",
    adultAmount: "40",
    childAmount: "15",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: "",
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createCampaign({
        data: {
          title: form.title,
          campaignType: form.campaignType,
          adultAmount: Number(form.adultAmount),
          childAmount: Number(form.childAmount),
          startDate: form.startDate,
          endDate: form.endDate,
        },
      });
      toast.success("Campagne créée — en attente de validation.");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Création impossible.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="rounded-full">Créer une campagne</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouvelle campagne de cotisation</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="t">Titre</Label>
            <Input
              id="t"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Type</Label>
            <Select
              value={form.campaignType}
              onValueChange={(v) => setForm({ ...form, campaignType: v as "annual" | "exceptional" })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="annual">Annuelle</SelectItem>
                <SelectItem value="exceptional">Exceptionnelle</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="aa">Montant adulte (€)</Label>
              <Input
                id="aa"
                type="number"
                min="0"
                value={form.adultAmount}
                onChange={(e) => setForm({ ...form, adultAmount: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ca">Montant enfant (€)</Label>
              <Input
                id="ca"
                type="number"
                min="0"
                value={form.childAmount}
                onChange={(e) => setForm({ ...form, childAmount: e.target.value })}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sd">Début</Label>
              <Input
                id="sd"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ed">Fin</Label>
              <Input
                id="ed"
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                required
              />
            </div>
          </div>
          <Button type="submit" className="w-full rounded-full">
            Soumettre à validation
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RecordPaymentDialog({
  campaignId,
  families,
}: {
  campaignId: string;
  families: { id: string; name: string }[];
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [subFamilyId, setSubFamilyId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"transfer" | "cash" | "check" | "mobile">("transfer");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await recordPayment({
        data: { campaignId, subFamilyId, amount: Number(amount), paidAt, method },
      });
      toast.success("Paiement enregistré.");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible.");
    }
  }

  if (!families.length) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" className="mt-3 rounded-full">
          Enregistrer un paiement
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Paiement d'une sous-famille</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label>Sous-famille</Label>
            <Select value={subFamilyId} onValueChange={setSubFamilyId}>
              <SelectTrigger>
                <SelectValue placeholder="Choisir…" />
              </SelectTrigger>
              <SelectContent>
                {families.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="am">Montant (€)</Label>
              <Input
                id="am"
                type="number"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pa">Date</Label>
              <Input
                id="pa"
                type="date"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Moyen</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as typeof method)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="transfer">Virement</SelectItem>
                <SelectItem value="cash">Espèces</SelectItem>
                <SelectItem value="check">Chèque</SelectItem>
                <SelectItem value="mobile">Paiement mobile</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="no">Note interne (facultatif)</Label>
            <Textarea id="no" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
          </div>
          <Button type="submit" className="w-full rounded-full" disabled={!subFamilyId}>
            Enregistrer
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
