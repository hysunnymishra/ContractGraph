import { AppShell } from "@/components/app-shell";
import { WorkspaceProvider } from "@/features/catalog/workspace-provider";

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceProvider><AppShell>{children}</AppShell></WorkspaceProvider>;
}
