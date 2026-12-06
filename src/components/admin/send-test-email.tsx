"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function SendTestEmailButton({ configured }: { configured: boolean }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setPending(true);
    setMessage(null);
    setError(null);
    try {
      const response = await fetch("/api/email/test", { method: "POST" });
      const json = (await response.json()) as { error?: string; to?: string; note?: string };
      if (!response.ok) {
        setError(json.error ?? "Could not send the test email.");
        return;
      }
      setMessage(`Sent to ${json.to}. ${json.note ?? ""}`.trim());
    } catch {
      setError("Could not reach the email service.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="surface-card space-y-3 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium">Resend test email</p>
          <p className="text-sm text-muted-foreground">
            Sends one branded test message to your signed-in account. Welcome, reset, and billing emails stay off until
            this works.
          </p>
        </div>
        <Button type="button" onClick={() => void send()} disabled={pending || !configured}>
          {pending ? "Sending…" : "Send test email"}
        </Button>
      </div>
      {!configured ? (
        <p className="text-sm text-amber-800">Add RESEND_API_KEY and EMAIL_FROM, then restart the app.</p>
      ) : null}
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
