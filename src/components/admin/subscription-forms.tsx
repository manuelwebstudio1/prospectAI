"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import {
  extendSubscriptionAction,
  suspendSubscriptionAction,
  type AdminActionState,
} from "@/app/admin/actions";

export function SuspendSubscriptionButton({
  organizationId,
  paused,
}: {
  organizationId: string;
  paused: boolean;
}) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(suspendSubscriptionAction, null);
  return (
    <form action={action} className="inline">
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="suspend" value={paused ? "0" : "1"} />
      {state?.error ? <p className="text-xs text-red-600">{state.error}</p> : null}
      <Button type="submit" size="sm" variant={paused ? "outline" : "destructive"} disabled={pending}>
        {pending ? "Saving…" : paused ? "Restore" : "Suspend"}
      </Button>
    </form>
  );
}

export function ExtendSubscriptionForm({ organizationId }: { organizationId: string }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(extendSubscriptionAction, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="organizationId" value={organizationId} />
      <select name="planSlug" defaultValue="starter" className="h-8 rounded-lg border bg-background px-2 text-sm">
        <option value="starter">Starter</option>
        <option value="professional">Professional</option>
        <option value="agency">Agency</option>
      </select>
      <input
        name="days"
        type="number"
        min={1}
        max={366}
        defaultValue={30}
        className="h-8 w-20 rounded-lg border bg-background px-2 text-sm"
      />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Saving…" : "Activate / extend"}
      </Button>
      {state?.error ? <span className="text-xs text-red-600">{state.error}</span> : null}
      {state?.success ? <span className="text-xs text-emerald-700">{state.success}</span> : null}
    </form>
  );
}
