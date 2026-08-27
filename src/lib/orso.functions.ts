import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

/** Caller identity: member row + active board role code (if any). */
async function loadCaller(supabase: any, userId: string) {
  const { data: member } = await supabase
    .from("members")
    .select("id, first_name, last_name, is_sub_family_head, sub_family_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (!member) throw new Error("Aucun membre n'est rattaché à ce compte.");
  const { data: assignment } = await supabase
    .from("board_assignments")
    .select("role_id, board_roles(code, title)")
    .eq("member_id", member.id)
    .eq("active", true)
    .maybeSingle();
  return {
    member,
    roleCode: (assignment?.board_roles?.code as string | undefined) ?? null,
    roleTitle: (assignment?.board_roles?.title as string | undefined) ?? null,
  };
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function audit(
  db: any,
  actorId: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  details: Record<string, unknown> = {},
) {
  await db
    .from("audit_logs")
    .insert({ actor_id: actorId, action, entity, entity_id: entityId, details });
}

/* ------------------------------------------------------------------ */
/* Bootstrap — one-time creation of the very first account (President) */
/* ------------------------------------------------------------------ */
export const bootstrapFirstAccount = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ email: z.string().email(), password: z.string().min(8) }).parse(input),
  )
  .handler(async ({ data }) => {
    const db = await admin();
    const { count } = await db
      .from("members")
      .select("id", { count: "exact", head: true })
      .not("user_id", "is", null);
    if ((count ?? 0) > 0) {
      throw new Error(
        "L'espace est déjà initialisé. Connectez-vous ou demandez une invitation à votre chef de sous-famille.",
      );
    }
    const { data: presidency } = await db
      .from("board_assignments")
      .select("member_id, board_roles!inner(code)")
      .eq("active", true)
      .eq("board_roles.code", "president")
      .maybeSingle();
    if (!presidency) throw new Error("Aucun Président n'est défini.");

    const { data: created, error } = await db.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });
    if (error) throw new Error(error.message);
    await db
      .from("members")
      .update({ user_id: created.user.id, email: data.email, status: "active" })
      .eq("id", presidency.member_id);
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* Invitations                                                         */
/* ------------------------------------------------------------------ */
export const createInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        firstName: z.string().min(1),
        lastName: z.string().min(1),
        email: z.string().email(),
        phone: z.string().optional().nullable(),
        birthDate: z.string().optional().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { member } = await loadCaller(context.supabase, context.userId);
    if (!member.is_sub_family_head) {
      throw new Error("Seuls les chefs de sous-famille peuvent inviter un membre.");
    }
    const db = await admin();
    const { data: newMember, error: memberError } = await db
      .from("members")
      .insert({
        first_name: data.firstName,
        last_name: data.lastName,
        email: data.email,
        phone: data.phone ?? null,
        birth_date: data.birthDate || null,
        sub_family_id: member.sub_family_id,
        status: "invited",
      })
      .select("id")
      .single();
    if (memberError) throw new Error(memberError.message);

    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await db.from("invitations").insert({
      token_hash: await sha256(token),
      first_name: data.firstName,
      last_name: data.lastName,
      email: data.email,
      phone: data.phone ?? null,
      birth_date: data.birthDate || null,
      sub_family_id: member.sub_family_id,
      invited_by: member.id,
      member_id: newMember.id,
      expires_at: expiresAt,
    });
    if (error) throw new Error(error.message);
    await audit(db, member.id, "invitation.created", "members", newMember.id, {
      email: data.email,
    });
    return { token, expiresAt };
  });

export const checkInvitation = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: z.string().min(10) }).parse(input))
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: invite } = await db
      .from("invitations")
      .select("first_name, expires_at, used_at")
      .eq("token_hash", await sha256(data.token))
      .maybeSingle();
    if (!invite) return { status: "invalid" as const, firstName: null };
    if (invite.used_at) return { status: "used" as const, firstName: invite.first_name };
    if (new Date(invite.expires_at) < new Date())
      return { status: "expired" as const, firstName: invite.first_name };
    return { status: "valid" as const, firstName: invite.first_name };
  });

export const activateInvitation = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ token: z.string().min(10), password: z.string().min(8) }).parse(input),
  )
  .handler(async ({ data }) => {
    const db = await admin();
    const tokenHash = await sha256(data.token);
    const { data: invite } = await db
      .from("invitations")
      .select("id, email, member_id, expires_at, used_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();
    if (!invite) throw new Error("Ce lien d'invitation n'est pas valide.");
    if (invite.used_at) throw new Error("Ce lien a déjà été utilisé.");
    if (new Date(invite.expires_at) < new Date()) {
      throw new Error(
        "Ce lien d'invitation a expiré. Demandez-en un nouveau à votre chef de sous-famille.",
      );
    }
    const { data: created, error } = await db.auth.admin.createUser({
      email: invite.email,
      password: data.password,
      email_confirm: true,
    });
    if (error) throw new Error(error.message);
    await db
      .from("members")
      .update({ user_id: created.user.id, status: "active" })
      .eq("id", invite.member_id);
    await db.from("invitations").update({ used_at: new Date().toISOString() }).eq("id", invite.id);
    return { email: invite.email as string };
  });

/* ------------------------------------------------------------------ */
/* Dues campaigns                                                      */
/* ------------------------------------------------------------------ */
export const createCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        title: z.string().min(3),
        campaignType: z.enum(["annual", "exceptional"]),
        adultAmount: z.number().min(0),
        childAmount: z.number().min(0),
        startDate: z.string(),
        endDate: z.string(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { member, roleCode } = await loadCaller(context.supabase, context.userId);
    if (roleCode !== "treasurer" && roleCode !== "deputy_treasurer") {
      throw new Error("Seule la Trésorerie peut créer une campagne.");
    }
    const db = await admin();
    const { data: campaign, error } = await db
      .from("dues_campaigns")
      .insert({
        title: data.title,
        campaign_type: data.campaignType,
        adult_amount: data.adultAmount,
        child_amount: data.childAmount,
        start_date: data.startDate,
        end_date: data.endDate,
        status: "pending",
        created_by: member.id,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await audit(db, member.id, "campaign.created", "dues_campaigns", campaign.id, {
      title: data.title,
    });
    return { id: campaign.id as string };
  });

export const decideCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        campaignId: z.string().uuid(),
        approve: z.boolean(),
        comment: z.string().optional().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { member, roleCode } = await loadCaller(context.supabase, context.userId);
    const db = await admin();
    const { data: setting } = await db
      .from("app_settings")
      .select("value")
      .eq("key", "president_unavailable")
      .maybeSingle();
    const delegated = Boolean(setting?.value?.active);
    const allowed =
      roleCode === "president" || (roleCode === "vice_president" && delegated);
    if (!allowed) {
      throw new Error(
        "Seul le Président (ou le Vice-Président si le Président est indisponible) peut décider.",
      );
    }
    if (!data.approve && !data.comment?.trim()) {
      throw new Error("Un motif est obligatoire pour un rejet.");
    }
    const { error } = await db
      .from("dues_campaigns")
      .update({
        status: data.approve ? "approved" : "rejected",
        rejection_comment: data.approve ? null : data.comment,
        decided_by: member.id,
        decided_at: new Date().toISOString(),
      })
      .eq("id", data.campaignId)
      .eq("status", "pending");
    if (error) throw new Error(error.message);

    if (data.approve) {
      const { data: campaign } = await db
        .from("dues_campaigns")
        .select("title, adult_amount, child_amount, end_date")
        .eq("id", data.campaignId)
        .maybeSingle();
      await db.from("messages").insert({
        scope: "public",
        title: `Nouvelle campagne : ${campaign?.title}`,
        body: `La campagne « ${campaign?.title} » est validée. Adultes : ${campaign?.adult_amount} € · Enfants : ${campaign?.child_amount} €. Clôture le ${campaign?.end_date}.`,
        author_id: member.id,
      });
    }
    await audit(
      db,
      member.id,
      data.approve ? "campaign.approved" : "campaign.rejected",
      "dues_campaigns",
      data.campaignId,
      { comment: data.comment ?? null, delegated },
    );
    return { ok: true };
  });

export const recordPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        campaignId: z.string().uuid(),
        subFamilyId: z.string().uuid(),
        amount: z.number().positive(),
        paidAt: z.string(),
        method: z.enum(["transfer", "cash", "check", "mobile"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { member, roleCode } = await loadCaller(context.supabase, context.userId);
    if (roleCode !== "treasurer" && roleCode !== "deputy_treasurer") {
      throw new Error("Seule la Trésorerie peut enregistrer un paiement.");
    }
    const db = await admin();
    const { error } = await db.from("payments").insert({
      campaign_id: data.campaignId,
      sub_family_id: data.subFamilyId,
      amount: data.amount,
      paid_at: data.paidAt,
      method: data.method,
      recorded_by: member.id,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Generates and publishes the closing report of every approved campaign past its end date. */
export const closeDueCampaigns = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const db = await admin();
    const today = new Date().toISOString().slice(0, 10);
    const { data: campaigns } = await db
      .from("dues_campaigns")
      .select("id, title, end_date, closing_report")
      .eq("status", "approved")
      .lt("end_date", today)
      .is("closing_report", null);
    if (!campaigns?.length) return { closed: 0 };

    const { data: families } = await db.from("sub_families").select("id, name");
    for (const campaign of campaigns) {
      const { data: payments } = await db
        .from("payments")
        .select("sub_family_id, amount")
        .eq("campaign_id", campaign.id);
      const paid = new Set((payments ?? []).map((p: any) => p.sub_family_id));
      const total = (payments ?? []).reduce((sum: number, p: any) => sum + Number(p.amount), 0);
      const report = {
        generated_at: new Date().toISOString(),
        total_collected: total,
        up_to_date: (families ?? []).filter((f: any) => paid.has(f.id)).map((f: any) => f.name),
        late: (families ?? []).filter((f: any) => !paid.has(f.id)).map((f: any) => f.name),
      };
      await db.from("dues_campaigns").update({ closing_report: report }).eq("id", campaign.id);
      await db.from("messages").insert({
        scope: "public",
        title: `Rapport de clôture — ${campaign.title}`,
        body: `Total collecté : ${total} €. À jour : ${report.up_to_date.join(", ") || "aucune"}. En retard : ${report.late.join(", ") || "aucune"}.`,
        author_id: null,
      });
    }
    return { closed: campaigns.length };
  });

/* ------------------------------------------------------------------ */
/* President availability                                              */
/* ------------------------------------------------------------------ */
export const setPresidentUnavailable = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { member, roleCode } = await loadCaller(context.supabase, context.userId);
    if (roleCode !== "president") throw new Error("Réservé au Président.");
    const db = await admin();
    await db
      .from("app_settings")
      .update({ value: { active: data.active }, updated_at: new Date().toISOString() })
      .eq("key", "president_unavailable");
    await audit(db, member.id, "president.availability", "app_settings", null, {
      unavailable: data.active,
    });
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */
export const createEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        title: z.string().min(3),
        description: z.string().optional().nullable(),
        location: z.string().optional().nullable(),
        startsAt: z.string(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { member, roleCode } = await loadCaller(context.supabase, context.userId);
    if (roleCode !== "organization_secretary") {
      throw new Error("Seul le Secrétaire à l'Organisation peut créer un événement.");
    }
    const db = await admin();
    const { data: event, error } = await db
      .from("events")
      .insert({
        title: data.title,
        description: data.description ?? null,
        location: data.location ?? null,
        starts_at: new Date(data.startsAt).toISOString(),
        created_by: member.id,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await db.from("messages").insert({
      scope: "public",
      title: `Nouvel événement : ${data.title}`,
      body: `${data.description ?? ""}\nLieu : ${data.location ?? "à préciser"} — le ${new Date(data.startsAt).toLocaleString("fr-FR")}.`,
      author_id: member.id,
    });
    return { id: event.id as string };
  });

export const cancelEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ eventId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { member, roleCode } = await loadCaller(context.supabase, context.userId);
    if (roleCode !== "organization_secretary" && roleCode !== "president") {
      throw new Error("Action réservée au Secrétaire à l'Organisation ou au Président.");
    }
    const db = await admin();
    await db.from("events").update({ cancelled: true }).eq("id", data.eventId);
    await audit(db, member.id, "event.cancelled", "events", data.eventId);
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* Discussions                                                         */
/* ------------------------------------------------------------------ */
export const repostToPublic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ messageId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { member, roleCode } = await loadCaller(context.supabase, context.userId);
    if (!roleCode) throw new Error("Réservé aux membres du Bureau.");
    const db = await admin();
    const { data: source } = await db
      .from("messages")
      .select("title, body, scope")
      .eq("id", data.messageId)
      .maybeSingle();
    if (!source || source.scope !== "board") throw new Error("Message introuvable.");
    await db.from("messages").insert({
      scope: "public",
      title: source.title,
      body: source.body,
      author_id: member.id,
    });
    await audit(db, member.id, "message.reposted", "messages", data.messageId);
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* Archive documents                                                   */
/* ------------------------------------------------------------------ */
export const listDocuments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { roleCode } = await loadCaller(context.supabase, context.userId);
    if (!roleCode) throw new Error("Accès réservé aux membres du Bureau.");
    const db = await admin();
    const { data } = await db
      .from("documents")
      .select(
        "id, name, doc_type, created_at, storage_path, author_id, deletion_requested_by, deletion_requested_at",
      )
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    const { data: members } = await db.from("members").select("id, first_name, last_name");
    const byId = new Map((members ?? []).map((m: any) => [m.id, `${m.first_name} ${m.last_name}`]));
    return (data ?? []).map((d: any) => ({
      ...d,
      author_name: byId.get(d.author_id) ?? "—",
      deletion_requested_name: d.deletion_requested_by
        ? (byId.get(d.deletion_requested_by) ?? "—")
        : null,
    }));
  });

export const addDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        name: z.string().min(2),
        docType: z.enum(["minutes", "report", "statutes", "other"]),
        storagePath: z.string().min(1),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { member, roleCode } = await loadCaller(context.supabase, context.userId);
    if (!roleCode) throw new Error("Accès réservé aux membres du Bureau.");
    const db = await admin();
    const { error } = await db.from("documents").insert({
      name: data.name,
      doc_type: data.docType,
      storage_path: data.storagePath,
      author_id: member.id,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Temporary signed URL, only for board members. */
export const getDocumentUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ documentId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { roleCode } = await loadCaller(context.supabase, context.userId);
    if (!roleCode) throw new Error("Accès réservé aux membres du Bureau.");
    const db = await admin();
    const { data: doc } = await db
      .from("documents")
      .select("storage_path")
      .eq("id", data.documentId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!doc) throw new Error("Document introuvable.");
    const { data: signed } = await db.storage
      .from("archives")
      .createSignedUrl(doc.storage_path, 300);
    return { url: signed?.signedUrl ?? null };
  });

export const requestDocumentDeletion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ documentId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { member, roleCode } = await loadCaller(context.supabase, context.userId);
    if (roleCode !== "president" && roleCode !== "auditor") {
      throw new Error("Seuls le Président et le Commissaire aux comptes peuvent le demander.");
    }
    const db = await admin();
    await db
      .from("documents")
      .update({
        deletion_requested_by: member.id,
        deletion_requested_at: new Date().toISOString(),
      })
      .eq("id", data.documentId)
      .is("deleted_at", null);
    await audit(db, member.id, "document.deletion_requested", "documents", data.documentId);
    return { ok: true };
  });

export const confirmDocumentDeletion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ documentId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { member, roleCode } = await loadCaller(context.supabase, context.userId);
    if (roleCode !== "president" && roleCode !== "auditor") {
      throw new Error("Seuls le Président et le Commissaire aux comptes peuvent confirmer.");
    }
    const db = await admin();
    const { data: doc } = await db
      .from("documents")
      .select("id, deletion_requested_by")
      .eq("id", data.documentId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!doc?.deletion_requested_by) throw new Error("Aucune demande de suppression en cours.");
    if (doc.deletion_requested_by === member.id) {
      throw new Error("La confirmation doit venir d'une autre personne que le demandeur.");
    }
    await db
      .from("documents")
      .update({ deleted_at: new Date().toISOString(), deletion_confirmed_by: member.id })
      .eq("id", data.documentId);
    await audit(db, member.id, "document.deleted", "documents", data.documentId, {
      requested_by: doc.deletion_requested_by,
    });
    return { ok: true };
  });
