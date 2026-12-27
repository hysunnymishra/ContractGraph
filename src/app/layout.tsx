import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { WorkspaceProvider } from "@/features/catalog/workspace-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "ContractGraph | API Intelligence",
  description: "API and integration dependency intelligence workspace.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><WorkspaceProvider><AppShell>{children}</AppShell></WorkspaceProvider></body></html>;
}
