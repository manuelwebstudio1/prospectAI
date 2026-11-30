import type { Metadata } from "next";
import { DiscoveryForm } from "./discovery-form";
import { integrationStatus } from "@/lib/env";

export const metadata: Metadata = { title: "Discover businesses" };

export default function DiscoveryPage() {
  const integrations = integrationStatus();
  return (
    <div className="mx-auto max-w-4xl animate-enter space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Discover businesses</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose a city, industry, and website status. We search for businesses in that area and check which ones still
          need a professional website.
        </p>
      </div>
      {!integrations.googlePlaces ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Live business search is not connected yet. You can still create a campaign, but results will be sample records
          for testing — not real Ghana businesses.
        </div>
      ) : null}
      <DiscoveryForm />
    </div>
  );
}
