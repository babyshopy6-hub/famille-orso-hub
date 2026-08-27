import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Network,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/orso";
import { MemberAvatar } from "@/components/MemberAvatar";
import { cn } from "@/lib/utils";


type NavItem = {
  to: string;
  label: string;
  icon: typeof Home;
  children?: readonly {
    to: string;
    label: string;
    search: { section: "organigramme" | "discussions" | "archive" };
  }[];
};

const BOARD_CHILDREN = [
  { to: "/bureau", label: "Organigramme", search: { section: "organigramme" } },
  { to: "/bureau", label: "Discussions internes", search: { section: "discussions" } },
  { to: "/bureau", label: "Archive", search: { section: "archive" } },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { data: me } = useMe();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.search as { section?: string } });
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, search?.section]);


  const { data: unread = 0 } = useQuery({
    queryKey: ["unread-announcements"],
    enabled: Boolean(me),
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("scope", "public")
        .gte("created_at", since);
      return count ?? 0;
    },
  });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const items: NavItem[] = [
    { to: "/accueil", label: "Accueil", icon: Home },
    ...(me?.roleCode
      ? [{ to: "/bureau", label: "Bureau", icon: ShieldCheck, children: BOARD_CHILDREN }]
      : []),
    { to: "/annuaire", label: "Membres", icon: Users },
    { to: "/cotisations", label: "Cotisations", icon: Wallet },
    { to: "/evenements", label: "Événements", icon: CalendarDays },
    { to: "/discussions", label: "Discussions", icon: MessageSquare },
  ];

  const isActive = (to: string) => pathname === to || pathname.startsWith(`${to}/`);

  const navLinks = (mini: boolean) =>
    items.map(({ to, label, icon: Icon, children: subItems }) => {
      const active = isActive(to);
      return (
        <div key={label}>
          <Link
            to={to}
            title={label}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "relative flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              active &&
                "bg-sidebar-active font-semibold text-sidebar-active-foreground hover:bg-sidebar-active hover:text-sidebar-active-foreground",
            )}
          >
            <Icon className="size-5 shrink-0" strokeWidth={1.75} />
            {!mini && <span className="truncate">{label}</span>}
            {active && !mini ? (
              <ChevronRight className="ml-auto size-4 shrink-0" strokeWidth={2} />
            ) : null}
          </Link>

          {subItems && active && !mini ? (
            <div className="bg-sidebar-accent/60 py-1">
              {subItems.map((sub) => {
                const subActive = (search?.section ?? "organigramme") === sub.search.section;
                return (
                  <Link
                    key={sub.label}
                    to={sub.to}
                    search={sub.search}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "block py-1.5 pl-11 pr-3 text-[0.8rem] text-sidebar-foreground/75 transition-colors hover:text-sidebar-active-foreground",
                      subActive && "font-semibold text-sidebar-active-foreground",
                    )}
                  >
                    {sub.label}
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
      );
    });


  return (
    <div className="min-h-screen bg-muted">
      {/* Barre supérieure */}
      <header className="fixed inset-x-0 top-0 z-50 flex h-12 items-center gap-2 border-b border-sidebar-border bg-sidebar px-2 text-sidebar-foreground sm:gap-3 sm:px-3">
        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Ouvrir le menu"
          className="rounded-md p-1.5 text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent lg:hidden"
        >
          <Menu className="size-5" />
        </button>
        <Link to="/accueil" className="flex min-w-0 items-center gap-2">

          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-sidebar-primary font-display text-sm font-bold text-sidebar-primary-foreground">
            O
          </span>
          <span className="truncate font-display text-sm font-semibold">Famille Orso</span>
        </Link>

        <div className="ml-auto flex min-w-0 items-center gap-2">
          <Link
            to="/discussions"
            aria-label="Annonces récentes"
            className="relative rounded-md p-1.5 text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent"
          >
            <Bell className="size-4" />
            {unread > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-sidebar-active px-1 text-[0.6rem] font-bold text-sidebar-active-foreground">
                {unread}
              </span>
            ) : null}
          </Link>

          <div className="flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1 hover:bg-sidebar-accent">
            <MemberAvatar
              path={me?.avatarUrl}
              firstName={me?.firstName}
              lastName={me?.lastName}
              className="size-7"
            />
            <div className="hidden min-w-0 leading-tight sm:block">
              <p className="truncate text-xs font-semibold">
                {me?.firstName} {me?.lastName}
              </p>
              <p className={cn(
                "truncate text-xs font-medium",
                me?.roleTitle ? "text-sidebar-active" : "text-sidebar-foreground/70",
              )}>
                {me?.roleTitle ?? "Membre"}
              </p>
            </div>
          </div>

          <button
            onClick={signOut}
            className="rounded-md p-1.5 text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent"
            aria-label="Se déconnecter"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </header>




      {/* Menu latéral (desktop) */}
      <aside
        className={cn(
          "fixed bottom-0 left-0 top-12 z-40 hidden flex-col bg-sidebar text-sidebar-foreground transition-[width] lg:flex",
          collapsed ? "w-16" : "w-[220px]",
        )}
      >
        <nav className="flex flex-1 flex-col overflow-y-auto py-1">{navLinks(collapsed)}</nav>

        <button
          onClick={() => setCollapsed((v) => !v)}
          className="flex items-center gap-3 border-t border-sidebar-border px-3 py-3 text-xs font-semibold text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent"
        >
          <ChevronLeft className={cn("size-4 transition-transform", collapsed && "rotate-180")} />
          {!collapsed && "Réduire le menu"}
        </button>
      </aside>

      {/* Tiroir de navigation (mobile / tablette) */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Fermer le menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-foreground/50"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[82vw] max-w-[280px] flex-col bg-sidebar text-sidebar-foreground shadow-xl">
            <div className="flex h-12 shrink-0 items-center gap-2 border-b border-sidebar-border px-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-md bg-sidebar-primary font-display text-sm font-bold text-sidebar-primary-foreground">
                O
              </span>
              <span className="truncate font-display text-sm font-semibold">Famille Orso</span>
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Fermer le menu"
                className="ml-auto rounded-md p-1.5 hover:bg-sidebar-accent"
              >
                <X className="size-4" />
              </button>
            </div>
            <nav className="flex flex-1 flex-col overflow-y-auto py-1">{navLinks(false)}</nav>
          </aside>
        </div>
      ) : null}

      <main
        className={cn(
          "min-w-0 pt-12 transition-[padding] lg:pl-[220px]",
          collapsed && "lg:pl-16",
        )}
      >
        <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:pt-6 lg:px-8 lg:pb-10">
          {children}
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-border bg-card lg:hidden">
        {items
          .filter(({ to }) => ["/accueil", "/bureau", "/annuaire", "/cotisations", "/discussions"].includes(to))
          .map(({ to, label, icon: Icon }) => {
            const active = isActive(to);
            return (
              <Link
                key={label}
                to={to}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[0.65rem]",
                  active ? "font-bold text-forest" : "font-medium text-muted-foreground",
                )}
              >
                <Icon
                  className="size-6 shrink-0"
                  strokeWidth={active ? 2.25 : 1.75}
                  fill={active ? "currentColor" : "none"}
                  fillOpacity={active ? 0.15 : 0}
                />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            );
          })}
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
    <header className="mb-6 grid grid-cols-[minmax(0,1fr)] items-end gap-3 sm:flex sm:flex-wrap sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-2xl text-foreground sm:text-3xl">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </header>

  );
}
