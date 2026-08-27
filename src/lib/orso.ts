import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Me = {
  memberId: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  subFamilyId: string | null;
  subFamilyName: string | null;
  isHead: boolean;
  roleCode: string | null;
  roleTitle: string | null;
  avatarUrl: string | null;
  presidentUnavailable: boolean;
};

export function age(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  const now = new Date();
  let a = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) a--;
  return a;
}

export function isAdult(birthDate: string | null): boolean | null {
  const a = age(birthDate);
  return a === null ? null : a >= 18;
}

export function isUpcoming(startsAt: string): boolean {
  return new Date(startsAt).getTime() > Date.now();
}

export function formatDate(value: string, withTime = false) {
  return new Date(value).toLocaleString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function formatMoney(amount: number | string) {
  return `${Number(amount).toLocaleString("fr-FR", { minimumFractionDigits: 0 })} €`;
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async (): Promise<Me | null> => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return null;
      const { data: member } = await supabase
        .from("members")
        .select("id, first_name, last_name, email, is_sub_family_head, sub_family_id, avatar_url")
        .eq("user_id", auth.user.id)
        .maybeSingle();
      if (!member) return null;
      const [{ data: assignment }, { data: family }, { data: setting }] = await Promise.all([
        supabase
          .from("board_assignments")
          .select("board_roles!inner(code, title, position)")
          .eq("member_id", member.id)
          .eq("active", true)
          .order("position", { referencedTable: "board_roles", ascending: true })
          .limit(1)
          .maybeSingle(),
        member.sub_family_id
          ? supabase.from("sub_families").select("name").eq("id", member.sub_family_id).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from("app_settings").select("value").eq("key", "president_unavailable").maybeSingle(),
      ]);
      const roleRaw = assignment?.board_roles;
      const role = Array.isArray(roleRaw)
        ? (roleRaw[0] as { code: string; title: string } | undefined)
        : (roleRaw as { code: string; title: string } | null | undefined);
      return {
        memberId: member.id,
        userId: auth.user.id,
        firstName: member.first_name,
        lastName: member.last_name,
        email: member.email,
        subFamilyId: member.sub_family_id,
        subFamilyName: (family as { name: string } | null)?.name ?? null,
        avatarUrl: member.avatar_url,
        isHead: member.is_sub_family_head,
        roleCode: role?.code ?? null,
        roleTitle: role?.title ?? null,
        presidentUnavailable: Boolean(
          (setting?.value as { active?: boolean } | null)?.active,
        ),
      };
    },
  });
}
