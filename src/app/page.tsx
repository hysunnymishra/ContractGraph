import Link from "next/link";
import { ArrowRight, ArrowUpRight, FileCode2, GitBranch, FlaskConical, ShieldCheck, CheckCircle2 } from "lucide-react";
import { BrandMark } from "@/components/app-shell";
import { paymentPreview } from "@/features/landing/payment-preview";
import { GraphPreview } from "@/features/auth/graph-preview";

const repo = "https://github.com/hysunnymishra/ContractGraph";
function Brand() {
  return <Link href="/" className="cg-wordmark" aria-label="ContractGraph home"><BrandMark/><span>Contract<span>Graph</span></span></Link>;
}
export default function Home() {
  return <div className="cg-home">
    <header className="cg-header">
      <Brand/>
      <nav aria-label="Product navigation">
        <Link className="cg-nav-link" href="/demo/analyze?sample=payments">Explore demo</Link>
        <a className="cg-nav-link" href={repo} target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={14}/></a>
        <Link href="/demo/analyze" className="cg-btn cg-btn-dark">Analyze API changes <ArrowRight size={16}/></Link>
      </nav>
    </header>
    <main id="main-content">
      <section className="cg-hero">
        <div className="cg-hero-copy">
          <div className="cg-kicker"><span className="cg-status-dot"/> API change impact analysis</div>
          <h1>Know what breaks <em>before you ship.</em></h1>
          <p>Compare two API contracts, trace changes to the services that use them, and generate regression checks before your next release.</p>
          <div className="cg-actions">
            <Link href="/demo/analyze" className="cg-btn cg-btn-green">Analyze API changes <ArrowRight size={18}/></Link>
            <Link href="/demo/analyze?sample=payments" className="cg-btn cg-btn-outline">Try with sample APIs</Link>
          </div>
          <div className="cg-assurance"><ShieldCheck size={18}/><span>No account. Your specifications stay in your browser.</span></div>
        </div>
        <div className="cg-live-preview"><GraphPreview preview={paymentPreview()}/></div>
      </section>
      <section className="cg-format-strip" aria-label="Supported formats">
        <span><CheckCircle2 size={16}/> OpenAPI 3.0 &amp; 3.1</span>
        <span><CheckCircle2 size={16}/> JSON &amp; YAML</span>
        <span><CheckCircle2 size={16}/> Local analysis</span>
        <span><CheckCircle2 size={16}/> Exportable evidence</span>
      </section>
      <section className="cg-method">
        <div className="cg-section-head"><h2>From a contract change to a release decision.</h2><p>A single investigation, from finding to evidence to the next action.</p></div>
        <div className="cg-method-grid">
          <article><FileCode2 size={24}/><h3>Detect the change</h3><p>See removed fields, changed types and compatibility findings with old and new values.</p>
            <div className="cg-example"><code>GET /payments</code><span className="cg-removed">− payment_status</span><small>Required response property removed</small></div></article>
          <article><GitBranch size={24}/><h3>Understand the impact</h3><p>Follow registered relationships to direct consumers and possible downstream effects.</p>
            <div className="cg-example cg-path"><span>Payments API</span><span>↓</span><span>Payment service <small>Direct</small></span><span>↓</span><span>Checkout workflow <small>Potential</small></span></div></article>
          <article><FlaskConical size={24}/><h3>Verify what matters</h3><p>Generate focused, offline regression checks and review cases that need manual testing.</p>
            <div className="cg-example"><code>scenario-001.test.ts</code><span className="cg-code"><CheckCircle2 size={15}/> Expected consumer contract</span><small>Export Vitest checks and synthetic fixtures</small></div></article>
        </div>
      </section>
      <section className="cg-privacy">
        <ShieldCheck size={32}/>
        <div><h2>Private by design. Useful without an account.</h2><p>Analysis runs in your browser. Results are saved locally, and clearing browser data removes them. Export your evidence before sharing or switching devices.</p><p>Impact depends on registered relationships; unsupported changes and unregistered consumers need review. Synthetic regression checks do not prove live integration correctness.</p></div>
        <Link href="/demo/analyze" className="cg-btn cg-btn-dark">Start an analysis <ArrowRight size={17}/></Link>
      </section>
    </main>
    <footer className="cg-footer"><Brand/><div><Link href="/demo/analyze?sample=payments">Try the example</Link><a href={repo} target="_blank" rel="noreferrer">Source &amp; documentation <ArrowUpRight size={13}/></a><Link href="/demo/settings">Local data</Link></div></footer>
  </div>;
}
