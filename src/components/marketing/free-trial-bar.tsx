import { CtaLink } from "@/components/marketing/cta-link";
import { formatCurrency } from "@/lib/utils";

export function FreeTrialBar() {
  return (
    <article className="marketing-card relative z-0 flex flex-col gap-6 p-6 ring-1 ring-[#e85a2a]/25 transition duration-300 ease-out hover:z-10 hover:-translate-y-2 hover:shadow-xl sm:flex-row sm:items-center sm:justify-between sm:p-7">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#e85a2a]">Free trial</p>
        <p className="mt-2 font-display text-4xl text-[#1c1917]">{formatCurrency(0)}</p>
        <p className="text-sm text-[#6f6a64]">7 days free</p>
        <ul className="mt-4 flex flex-col gap-2 text-sm text-[#3f3a36] sm:flex-row sm:flex-wrap sm:gap-x-6">
          <li>• Starter credits included</li>
          <li>• No payment to begin</li>
          <li>• Workspace kept after trial</li>
        </ul>
      </div>
      <div className="shrink-0">
        <CtaLink href="/register" variant="orange">
          Start 7-day free trial
        </CtaLink>
      </div>
    </article>
  );
}
