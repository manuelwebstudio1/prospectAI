import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Website",
  robots: { index: false, follow: false },
};

export default function PublicDemoLayout({ children }: { children: ReactNode }) {
  return children;
}
