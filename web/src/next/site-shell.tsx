'use client'

import type { ReactNode } from "react";
import { Layout } from "@/app/components/Layout";

export function SiteShell({ children }: { children: ReactNode }) {
  return <Layout>{children}</Layout>;
}
