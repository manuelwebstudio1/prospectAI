"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Menu, Moon, Search, Sun } from "lucide-react";
import { NotificationBell } from "@/components/notifications/notification-bell";
import type { NotificationRecord } from "@/services/workspace/types";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AppSidebar } from "@/components/layouts/app-sidebar";
import { workspaceNav } from "@/config/navigation";
import { initialsFromName } from "@/lib/utils";
import type { CurrentUser, PlanUsage } from "@/types";

function titleFromPath(pathname: string) {
  const items = workspaceNav.flatMap((section) => section.items);
  const match = items
    .filter(
      (item) =>
        pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href)),
    )
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (match) return match.label;
  if (pathname === "/dashboard") return "Overview";
  const last = pathname.split("/").filter(Boolean).pop() ?? "Overview";
  return last.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function AppHeader({
  user,
  plan,
  notifications = [],
}: {
  user: CurrentUser;
  plan: PlanUsage;
  notifications?: NotificationRecord[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const title = titleFromPath(pathname);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 inset-x-0 w-full border-b bg-background pt-[env(safe-area-inset-top,0px)]">
      <div className="grid h-14 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 pl-1 pr-1 sm:h-16 sm:gap-3 sm:px-6">
        <div className="lg:hidden">
          <Sheet open={navOpen} onOpenChange={setNavOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Open navigation</span>
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="p-0"
              onClick={(event) => {
                const target = event.target as HTMLElement | null;
                if (target?.closest("a")) setNavOpen(false);
              }}
            >
              <AppSidebar user={user} plan={plan} />
            </SheetContent>
          </Sheet>
        </div>

        <p className="min-w-0 truncate px-1 text-sm font-semibold text-foreground lg:hidden">
          {title}
        </p>

        <div className="hidden items-center gap-2 text-sm text-muted-foreground lg:flex">
          <Home className="h-4 w-4" />
          <span>/</span>
          <span className="font-medium text-foreground">{title}</span>
        </div>

        <div className="relative mx-auto hidden w-full max-w-md lg:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search businesses, campaigns, leads..."
            className="h-10 rounded-full bg-card pl-9 pr-14"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border bg-muted px-1.5 text-[10px] text-muted-foreground">
            ⌘K
          </kbd>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-0.5">
          <NotificationBell initial={notifications} />
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label="Toggle theme"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <Sun className="h-4 w-4 dark:hidden" />
            <Moon className="hidden h-4 w-4 dark:block" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-xs font-bold text-white"
                aria-label="Account menu"
              >
                {initialsFromName(user.fullName)}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>
                <div className="text-sm font-semibold">{user.fullName}</div>
                <div className="text-xs font-normal text-muted-foreground">{user.email}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {user.platformRole === "admin" || user.platformRole === "super_admin" ? (
                <DropdownMenuItem asChild>
                  <Link href="/admin">Admin console</Link>
                </DropdownMenuItem>
              ) : null}
              <DropdownMenuItem asChild>
                <Link href="/dashboard/settings">Settings</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/dashboard/billing">Billing</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout}>Log out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
