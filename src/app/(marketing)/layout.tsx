import { MarketingHeader } from "@/components/layouts/marketing-header";
import { MarketingFooter } from "@/components/layouts/marketing-footer";
import { JsonLd } from "@/components/seo/json-ld";
import { marketingGraph } from "@/lib/seo/schema";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="marketing-canvas flex min-h-screen flex-col">
      <JsonLd data={marketingGraph()} />
      <MarketingHeader />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}
