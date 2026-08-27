import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarHeart,
  Coins,
  Home,
  LogOut,
  MessagesSquare,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/orso";
import { AvatarUploader } from "@/components/AvatarUploader";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/accueil", label: "Accueil", icon: Home },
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

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex w-full max-w-7xl gap-6 px-4 py-6 lg:px-8">
        <aside className="sticky top-6 hidden h-[calc(100vh-3rem)] w-64 shrink-0 flex-col rounded-3xl bg-sidebar p-5 shadow-soft lg:flex">
          <Link to="/accueil" className="mb-8 block">
            <span className="font-display text-2xl font-semibold text-primary">Famille Orso</span>
            <span className="mt-1 block text-xs text-muted-foreground">
              L'espace privé de la famille
            </span>
          </Link>

          <nav className="flex flex-1 flex-col gap-1">
            {NAV.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={cn(
                  "flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold text-sidebar-foreground transition-colors hover:bg-sidebar-accent",
                  pathname === to && "bg-sidebar-accent text-sidebar-primary",
                )}
              >
                <Icon className="size-4.5" strokeWidth={2} />
                {label}
              </Link>
            ))}

            {me?.roleCode ? (
              <Link
                to="/bureau"
                className={cn(
                  "mt-3 flex items-center gap-3 rounded-2xl border border-board/30 bg-board-surface px-4 py-2.5 text-sm font-semibold text-board transition-colors hover:bg-board/10",
                  pathname.startsWith("/bureau") && "bg-board/15",
                )}
              >
                <ShieldCheck className="size-4.5" />
                Bureau
              </Link>
            ) : null}
          </nav>

          <div className="mt-4 rounded-2xl bg-card p-4 shadow-soft">
            {me ? (
              <div className="mb-3">
                <AvatarUploader
                  memberId={me.memberId}
                  userId={me.userId}
                  path={me.avatarUrl}
                  firstName={me.firstName}
                  lastName={me.lastName}
                />
              </div>
            ) : null}
            <p className="font-display text-base font-semibold">
              {me?.firstName} {me?.lastName}
            </p>
            <p className="text-xs text-muted-foreground">
              {me?.subFamilyName ?? "Sous-famille non définie"}
            </p>
            {me?.roleTitle ? (
              <p className="mt-1 text-xs font-semibold text-board">{me.roleTitle}</p>
            ) : null}
            <button
              onClick={signOut}
              className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-primary"
            >
              <LogOut className="size-3.5" /> Se déconnecter
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 pb-24 lg:pb-0">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-border bg-sidebar px-2 py-2 lg:hidden">
        {NAV.map(({ to, label, icon: Icon }) => (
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
        {me?.roleCode ? (
          <Link
            to="/bureau"
            className="flex flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[0.68rem] font-semibold text-board"
          >
            <ShieldCheck className="size-5" />
            Bureau
          </Link>
        ) : null}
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
