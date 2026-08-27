import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarHeart,
  ChevronLeft,
  Coins,
  Home,
  LogOut,
  MessagesSquare,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/orso";
import { AvatarUploader } from "@/components/AvatarUploader";
import { MemberAvatar } from "@/components/MemberAvatar";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/accueil", label: "Tableau de bord", icon: Home },
  { to: "/discussions", label: "Discussions", icon: MessagesSquare },
  { to: "/annuaire", label: "Membres", icon: Users },
  { to: "/cotisations", label: "Cotisations", icon: Coins },
  { to: "/evenements", label: "Événements", icon: CalendarHeart },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { data: me } = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [collapsed, setCollapsed] = useState(false);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const items = [
    ...NAV,
    ...(me?.roleCode ? [{ to: "/bureau", label: "Bureau", icon: ShieldCheck } as const] : []),
  ];

  return (
    <div className="min-h-screen bg-muted">
      {/* Barre supérieure */}
      <header className="fixed inset-x-0 top-0 z-50 flex h-12 items-center gap-3 bg-sidebar px-3 text-sidebar-foreground">
        <Link to="/accueil" className="flex min-w-0 items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-sidebar-primary font-display text-sm font-bold text-sidebar-primary-foreground">
            O
          </span>
          <span className="truncate font-display text-sm font-semibold">Famille Orso</span>
        </Link>
        <div className="ml-auto flex min-w-0 items-center gap-2">
          <span className="hidden truncate text-xs sm:block">
            Bonjour, {me?.firstName} {me?.lastName}
          </span>
          <MemberAvatar
            path={me?.avatarUrl}
            firstName={me?.firstName}
            lastName={me?.lastName}
            className="size-7"
          />
          <button
            onClick={signOut}
            className="rounded-md p-1.5 text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent"
            aria-label="Se déconnecter"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </header>

      {/* Menu latéral */}
      <aside
        className={cn(
          "fixed bottom-0 left-0 top-12 z-40 hidden flex-col bg-sidebar text-sidebar-foreground transition-[width] lg:flex",
          collapsed ? "w-16" : "w-56",
        )}
      >
        <nav className="flex flex-1 flex-col overflow-y-auto py-1">
          {items.map(({ to, label, icon: Icon }) => {
            const active = pathname === to || pathname.startsWith(`${to}/`);
            return (
              <Link
                key={to}
                to={to}
                title={label}
                className={cn(
                  "flex items-center gap-3 border-l-4 border-transparent px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-sidebar-accent",
                  active && "border-sidebar-primary bg-sidebar-accent text-sidebar-primary",
                )}
              >
                <Icon className="size-5 shrink-0" strokeWidth={2} />
                {!collapsed && <span className="truncate">{label}</span>}
              </Link>
            );
          })}

          {!collapsed && me ? (
            <div className="mt-4 border-t border-sidebar-border px-3 py-4">
              <AvatarUploader
                memberId={me.memberId}
                userId={me.userId}
                path={me.avatarUrl}
                firstName={me.firstName}
                lastName={me.lastName}
              />
              <p className="mt-2 truncate text-sm font-semibold">
                {me.firstName} {me.lastName}
              </p>
              <p className="truncate text-xs text-sidebar-foreground/70">
                {me.subFamilyName ?? "Sous-famille non définie"}
              </p>
              {me.roleTitle ? (
                <p className="mt-1 truncate text-xs font-semibold text-sidebar-primary">
                  {me.roleTitle}
                </p>
              ) : null}
            </div>
          ) : null}
        </nav>

        <button
          onClick={() => setCollapsed((v) => !v)}
          className="flex items-center gap-3 border-t border-sidebar-border px-3 py-3 text-xs font-semibold text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent"
        >
          <ChevronLeft className={cn("size-4 transition-transform", collapsed && "rotate-180")} />
          {!collapsed && "Réduire le menu"}
        </button>
      </aside>

      <main
        className={cn(
          "min-w-0 pt-12 transition-[padding] lg:pl-56",
          collapsed && "lg:pl-16",
        )}
      >
        <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 lg:px-8 lg:pb-10">{children}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-sidebar-border bg-sidebar px-2 py-2 lg:hidden">
        {items.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[0.68rem] font-semibold text-sidebar-foreground",
              pathname === to && "text-sidebar-primary",
            )}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}


export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string | undefined;
  action?: ReactNode | undefined;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl text-foreground">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}
