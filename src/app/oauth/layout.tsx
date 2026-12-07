import type { Metadata } from "next";
import type { ReactNode } from "react";
import { privateRobots } from "@/config/seo";

export const metadata: Metadata = { robots: privateRobots };

export default function OAuthLayout({ children }: { children: ReactNode }) {
  return children;
}
