"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { NotificationRecord } from "@/services/workspace/types";

export function NotificationBell({ initial }: { initial: NotificationRecord[] }) {
  const [items, setItems] = useState(initial);
  const [pending, start] = useTransition();
  const unread = items.filter((item) => !item.read_at).length;

  useEffect(() => {
    setItems(initial);
  }, [initial]);

  function markRead(id: string) {
    start(async () => {
      await fetch("/api/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      setItems((current) => current.map((item) => (item.id === id ? { ...item, read_at: new Date().toISOString() } : item)));
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative rounded-full" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          {unread ? (
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#e85a2a]" />
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">No notices yet.</p>
        ) : (
          items.map((item) => (
            <DropdownMenuItem
              key={item.id}
              className="flex cursor-pointer flex-col items-start gap-0.5 whitespace-normal py-2"
              onSelect={() => {
                if (!item.read_at) markRead(item.id);
                if (item.href) window.location.href = item.href;
              }}
            >
              <span className={`text-sm ${item.read_at ? "font-medium" : "font-semibold"}`}>{item.title}</span>
              {item.body ? <span className="text-xs text-muted-foreground">{item.body}</span> : null}
            </DropdownMenuItem>
          ))
        )}
        {pending ? <p className="px-2 pb-2 text-[11px] text-muted-foreground">Updating…</p> : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
