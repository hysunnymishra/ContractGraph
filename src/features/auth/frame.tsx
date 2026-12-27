import Link from "next/link";
import { BrandMark } from "@/components/app-shell";

export function Wordmark() {
  return <Link href="/" className="public-brand"><BrandMark /><span>ContractGraph</span></Link>;
}
export function AuthFrame({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <main className="auth-page">
    <header className="auth-header"><Wordmark /><Link href="/demo">Explore demo</Link></header>
    <section className="auth-card">
      <div className="auth-heading"><span className="eyebrow">ContractGraph workspace</span><h1>{title}</h1><p>{description}</p></div>
      {children}
    </section>
    <footer className="auth-footer">ContractGraph · API dependency intelligence</footer>
  </main>;
}
