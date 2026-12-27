import Link from "next/link";
import Image from "next/image";
import { ArrowRight, GitBranch, Layers3, FlaskConical } from "lucide-react";
import { Wordmark } from "@/features/auth/frame";
import { paymentPreview } from "@/features/landing/payment-preview";
import { GraphPreview } from "@/features/auth/graph-preview";

export default function Home() {
  return <div className="landing">
    <header className="landing-nav"><Wordmark /><nav aria-label="Product navigation">
      <Link href="/demo">Explore demo</Link><Link href="/login">Sign in</Link><Link href="/demo/analyze" className="button primary">Analyze API changes <ArrowRight size={15}/></Link>
    </nav></header>
    <main>
      <section className="landing-hero">
        <div className="hero-copy"><span className="eyebrow">API dependency intelligence</span>
          <h1>Know what breaks before you ship.</h1>
          <p>Compare OpenAPI specifications, detect breaking changes, trace affected dependencies, and generate executable regression tests.</p>
          <div className="hero-actions"><Link href="/demo/analyze" className="button primary">Analyze API changes <ArrowRight size={17}/></Link><Link href="/demo/analyze?sample=payments" className="button secondary">Try with sample APIs</Link></div>
          <p className="hero-assurance">No signup required · Browser-local processing · OpenAPI 3.0 and 3.1</p>
        </div>
        <GraphPreview preview={paymentPreview()} />
      </section>
      <section className="landing-capabilities"><span className="eyebrow">Product capabilities</span><h2>From schema change to downstream impact</h2>
        <div className="capability-grid">
          {[
            { icon: Layers3, title: "Catch breaking API changes", text: "Compare OpenAPI versions to identify removed fields, changed types and compatibility risks." },
            { icon: GitBranch, title: "See which workflows are at risk", text: "Trace registered dependencies from a changed endpoint to downstream services and workflows." },
            { icon: FlaskConical, title: "Generate executable regression tests", text: "Build test cases from findings, review their evidence and export supported fixtures and assertions." },
          ].map(({ icon: Icon, title, text }) => <article key={title}><span className="cap-icon"><Icon size={21}/></span><h3>{title}</h3><p>{text}</p></article>)}
        </div>
      </section>
      <section className="landing-product">
        <div><span className="eyebrow">Inside the workspace</span><h2>Explore the dependency graph</h2>
          <p>Inspect a fictional payment integration in the interactive workspace.</p></div>
        <Link href="/demo/dependencies" aria-label="Explore the local dependency workspace">
          <Image unoptimized loading="eager" src="/product-demo-preview.png" width={1440} height={900} alt="ContractGraph dependency workspace with a fictional payment graph" />
        </Link>
      </section>
      <section className="landing-cta"><div><h2>Explore a change from contract to workflow</h2><p>Open the local demo to compare versions and inspect downstream impact.</p></div>
        <Link href="/demo" className="button primary">Open demo <ArrowRight size={16}/></Link></section>
    </main>
    <footer className="landing-footer"><Wordmark /><span>API dependency intelligence</span></footer>
  </div>;
}
