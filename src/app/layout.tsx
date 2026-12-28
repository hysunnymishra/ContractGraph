import type { Metadata } from "next";
import "./globals.css";
import "./experience.css";

export const metadata: Metadata = {
  title: "ContractGraph — Know what breaks before you ship",
  description: "Compare OpenAPI contracts, trace registered dependencies and generate regression checks. No account required; your files stay in your browser.",
  applicationName: "ContractGraph",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
