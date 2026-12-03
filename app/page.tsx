"use client";
import { useState } from "react";
import { Activity, ArrowDownRight, ArrowRight, BarChart3, Bell, ChevronDown, CircleHelp, ClipboardCheck, Clock3, FileText, Gauge, Globe2, LayoutDashboard, Menu, Plus, Search, Settings2, ShieldCheck, ShoppingBag, Sparkles, Target, X, Zap } from "lucide-react";

type Section = "Overview" | "New audit" | "Audit history" | "Findings" | "Reports";
const navItems: { label: Section; icon: typeof LayoutDashboard }[] = [
  { label: "Overview", icon: LayoutDashboard }, { label: "New audit", icon: Plus },
  { label: "Audit history", icon: Clock3 }, { label: "Findings", icon: ClipboardCheck }, { label: "Reports", icon: FileText },
];
function BrandMark() { return <div className="brand-mark" aria-hidden="true"><span /><span /><span /></div>; }

function Sidebar({ active, onNavigate, open, onClose }: { active: Section; onNavigate: (section: Section) => void; open: boolean; onClose: () => void }) {
  return <>
    {open && <button className="mobile-scrim" aria-label="Close menu" onClick={onClose} />}
    <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
      <div className="brand-row"><BrandMark /><div className="brand-copy"><strong>eizora<span>.</span></strong><small>CRO STUDIO</small></div><button className="icon-button sidebar-close" onClick={onClose} aria-label="Close navigation"><X size={18} /></button></div>
      <div className="workspace-switch"><div className="workspace-avatar">E</div><div className="workspace-copy"><strong>Eizora Workspace</strong><span>Personal workspace</span></div><ChevronDown size={15} className="muted-icon" /></div>
      <div className="nav-label">WORKSPACE</div>
      <nav className="main-nav">{navItems.map(({ label, icon: Icon }) => <button key={label} onClick={() => { onNavigate(label); onClose(); }} className={`nav-item ${active === label ? "nav-active" : ""}`}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{label === "New audit" && <span className="nav-plus">+</span>}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="sidebar-tip"><div className="tip-icon"><Sparkles size={16} /></div><strong>Better experiences.<br />Better outcomes.</strong><p>Find the friction. Fix what matters.</p></div>
        <button className="nav-item muted-nav"><Settings2 size={17} /><span>Settings</span></button><button className="nav-item muted-nav"><CircleHelp size={17} /><span>Help &amp; support</span></button>
        <div className="sidebar-footer"><span className="status-dot" /> All systems operational</div><div className="powered">AN EIZORA LABS PRODUCT</div>
      </div>
    </aside>
  </>;
}

function Overview({ onStart }: { onStart: () => void }) {
  return <div className="page-content">
    <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> YOUR CONVERSION WORKSPACE</div><h1>Good work starts<br className="mobile-break" /> with <span>good insight.</span></h1><p className="page-subtitle">Understand your website. Uncover friction. Make every visit count.</p></div><button className="primary-button" onClick={onStart}><Plus size={17} /> Start a new audit <ArrowRight size={16} /></button></div>
    <div className="metrics-grid">
      <div className="metric-card"><div className="metric-top"><span>Total audits</span><span className="metric-icon blue"><Activity size={17} /></span></div><div className="metric-value">0</div><div className="metric-foot">Your audit activity will appear here</div></div>
      <div className="metric-card"><div className="metric-top"><span>Average CRO score</span><span className="metric-icon violet"><Gauge size={17} /></span></div><div className="metric-value metric-muted">—<small>/ 100</small></div><div className="metric-foot">Available after your first audit</div></div>
      <div className="metric-card"><div className="metric-top"><span>Open findings</span><span className="metric-icon amber"><Target size={17} /></span></div><div className="metric-value">0</div><div className="metric-foot">No unresolved findings yet</div></div>
      <div className="metric-card"><div className="metric-top"><span>Reports created</span><span className="metric-icon green"><FileText size={17} /></span></div><div className="metric-value">0</div><div className="metric-foot">Your exported reports will appear here</div></div>
    </div>
    <div className="content-grid">
      <section className="panel recent-panel"><div className="panel-heading"><div><h2>Recent audits</h2><p>Your latest website analyses</p></div><button className="text-button" onClick={onStart}>New audit <ArrowRight size={14} /></button></div>
        <div className="empty-state"><div className="empty-illustration"><div className="empty-orbit orbit-one" /><div className="empty-orbit orbit-two" /><div className="empty-center"><Globe2 size={25} /></div><span className="orbit-dot dot-a" /><span className="orbit-dot dot-b" /><span className="orbit-dot dot-c" /></div><h3>Your first insight is one audit away</h3><p>Run an analysis on your website to start uncovering opportunities to improve its user experience and conversion journey.</p><button className="secondary-button" onClick={onStart}><Plus size={16} /> Create your first audit</button></div>
      </section>
      <section className="panel side-panel"><div className="panel-heading"><div><h2>How it works</h2><p>A clear path to better experiences</p></div><span className="sparkle-small"><Sparkles size={17} /></span></div>
        <div className="steps-list"><div className="step-item"><div className="step-number">01</div><div><strong>Enter your website</strong><p>Start with a URL or choose a guided audit.</p></div></div><div className="step-item"><div className="step-number">02</div><div><strong>Discover friction</strong><p>Review evidence-backed UX and CRO findings.</p></div></div><div className="step-item"><div className="step-number">03</div><div><strong>Prioritize improvements</strong><p>Focus on the changes that matter most.</p></div></div><div className="step-item"><div className="step-number">04</div><div><strong>Track your progress</strong><p>Compare audits and share clear reports.</p></div></div></div>
        <div className="principle-note"><ShieldCheck size={16} /><span>Evidence first. No invented metrics or conversion claims.</span></div>
      </section>
    </div>
    <div className="bottom-strip"><div className="strip-icon"><Zap size={17} /></div><div><strong>Built for clarity, not vanity metrics.</strong><span>Every finding will distinguish what we observed from what still needs verification.</span></div><ArrowDownRight size={17} className="strip-arrow" /></div>
  </div>;
}

type ImageEvidence = { index: number; src: string; alt: string | null; hasAlt: boolean; classification: string; reason: string; className: string };
type CtaEvidence = { label: string; kind: string; element: string; destination: string; formMethod?: string };
type AuditPage = { title: string | null; description: string | null; h1Count: number; headings: { level: string; text: string }[]; imageCount: number; imagesMissingAlt: number; imagesEmptyAlt: number; imagesEmptyAltProductContext: number; imagesEmptyAltContentContext: number; imagesEmptyAltLikelyDecorative: number; imagesEmptyAltManualReview: number; imagesMissingAltProductContext: number; linkCount: number; formCount: number; ctaCount: number; primaryCtaCount: number; secondaryCtaCount: number; hasViewport: boolean; canonical: string | null; imageEvidence: ImageEvidence[]; ctaEvidence: CtaEvidence[]; formEvidence: { action: string; method: string; id: string }[] };
type AuditResult = {
  url: string; analyzedAt: string; note: string; page: AuditPage;
  findings: { id: string; title: string; category: string; severity: string; status: string; confidence: string; evidence: string; recommendation: string }[];
};
function EvidenceImage({ image }: { image: ImageEvidence }) {
  const [failed, setFailed] = useState(false);
  if (!image.src) return <div className="image-preview-missing">No usable image URL found in static HTML</div>;
  if (failed) return <a className="image-preview-missing image-preview-link" href={image.src} target="_blank" rel="noreferrer">Preview blocked by source · Open image</a>;
  // eslint-disable-next-line @next/next/no-img-element -- arbitrary customer image URLs are intentionally previewed without remote image configuration or an image proxy.
  return <a href={image.src} target="_blank" rel="noreferrer" aria-label={"Open image " + image.index + " in a new tab"}><img className="image-evidence-preview" src={image.src} alt="" loading="lazy" decoding="async" referrerPolicy="strict-origin-when-cross-origin" onError={() => setFailed(true)} /></a>;
}
function EvidenceExplorer({ page }: { page: AuditPage }) {
  const [filter, setFilter] = useState("all");
  const [reviewed, setReviewed] = useState<Record<number, boolean>>({});
  const filteredImages = page.imageEvidence.filter((image) => filter === "all" || image.classification === filter);
  const filters = [{ id: "all", label: "All images" }, { id: "product-context", label: "Product detail candidates" }, { id: "content-context", label: "Blog / collection / navigation" }, { id: "likely-decorative", label: "Likely decorative" }, { id: "manual-review", label: "Needs review" }, { id: "missing-alt", label: "No alt attribute" }];
  return <section className="evidence-explorer">
    <div className="evidence-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> INSPECT THE SOURCE</div><h2>Evidence explorer</h2><p>Review the actual elements behind the analyzer’s classifications.</p></div><span className="evidence-limit">Up to 200 flagged images · 100 CTAs</span></div>
    <details className="evidence-group" open>
      <summary><span>Image evidence</span><span>{page.imageEvidence.length} elements captured</span></summary>
      <div className="evidence-body">
        <div className="evidence-filters">{filters.map((item) => <button key={item.id} className={filter === item.id ? "evidence-filter active" : "evidence-filter"} onClick={() => setFilter(item.id)}>{item.label}</button>)}</div>
        {filteredImages.length ? <div className="image-evidence-list">{filteredImages.map((image) => <article className="image-evidence-card" key={image.index}>
          <div className="evidence-item-top"><strong>Image #{image.index}</strong><span className={"evidence-tag " + image.classification}>{image.classification.replaceAll("-", " ")}</span></div>
          <div className="image-preview-wrap"><EvidenceImage image={image} /><div><p><b>Alt attribute:</b> {image.hasAlt ? (image.alt ? image.alt : <i>Present but empty</i>) : <i>Not present</i>}</p><p><b>Why classified:</b> {image.reason}</p></div></div>
          {image.className && <p><b>Class:</b> <code>{image.className}</code></p>}
          {image.src && <p className="evidence-source"><b>Image source:</b> <a href={image.src} target="_blank" rel="noreferrer">{image.src}</a></p>}
          <button className={reviewed[image.index] ? "review-toggle reviewed" : "review-toggle"} onClick={() => setReviewed((current) => ({ ...current, [image.index]: !current[image.index] }))}>{reviewed[image.index] ? "✓ Reviewed" : "Mark as reviewed"}</button>
        </article>)}</div> : <p className="evidence-empty">No images match this filter.</p>}
        <p className="evidence-footnote">These labels are heuristic HTML-context signals, not visual confirmation. Review the image itself before changing alternative text.</p>
      </div>
    </details>
    <details className="evidence-group" open>
      <summary><span>Call-to-action evidence</span><span>{page.ctaEvidence.length} matched labels</span></summary>
      <div className="evidence-body">
        {page.ctaEvidence.length ? <div className="cta-evidence-list">{page.ctaEvidence.map((cta, index) => <article className="cta-evidence-card" key={index}>
          <div className="evidence-item-top"><strong>{cta.label}</strong><span className={"evidence-tag " + cta.kind}>{cta.kind}</span></div>
          <p><b>Element:</b> {cta.element}{cta.formMethod ? " · form method: " + cta.formMethod.toUpperCase() : ""}</p>
          {cta.destination ? <p className="evidence-source"><b>Destination:</b> <a href={cta.destination} target="_blank" rel="noreferrer">{cta.destination}</a></p> : <p><b>Destination:</b> No link destination detected for this element.</p>}
        </article>)}</div> : <p className="evidence-empty">No CTA labels matched the current phrase groups. Custom wording and JavaScript controls may not be detected.</p>}
        {page.formEvidence.length > 0 && <div className="form-evidence"><strong>Detected form destinations</strong>{page.formEvidence.map((form, index) => <p key={index}><b>{form.method.toUpperCase()}</b> · {form.action || "Current page"}{form.id ? " · #" + form.id : ""}</p>)}</div>}<p className="evidence-footnote">CTA matching uses a phrase list. A matched label is not proof that the action is visually prominent or works correctly.</p>
      </div>
    </details>
    <details className="evidence-group">
      <summary><span>Heading outline</span><span>{page.headings.length} headings captured</span></summary>
      <div className="evidence-body heading-outline">
        {page.headings.length ? page.headings.map((heading, index) => <div className="outline-row" key={index}><span>{heading.level.toUpperCase()}</span><p>{heading.text}</p></div>) : <p className="evidence-empty">No headings were extracted from the returned HTML.</p>}
      </div>
    </details>
  </section>;
}
function NewAudit() {
  const [url, setUrl] = useState(""); const [type, setType] = useState("Full website");
  const [loading, setLoading] = useState(false); const [error, setError] = useState(""); const [result, setResult] = useState<AuditResult | null>(null);
  const types = [{ name: "Full website", desc: "A broad look at your website", icon: Globe2 }, { name: "Landing page", desc: "Focus on one campaign page", icon: Target }, { name: "E-commerce", desc: "Product and shopping journey", icon: ShoppingBag }];
  async function runAudit() {
    setLoading(true); setError(""); setResult(null);
    try {
      const response = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The analysis could not be completed.");
      setResult(data);
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong. Please try again."); }
    finally { setLoading(false); }
  }
  return <div className="page-content inner-page"><div className="eyebrow"><span className="eyebrow-line" /> WEBSITE ANALYSIS</div><h1>Start a <span>new audit.</span></h1><p className="page-subtitle">Enter a public website URL and inspect its page structure and conversion signals.</p>
    <div className="audit-form-card"><div className="form-step"><span>01</span><div><h2>Which website should we look at?</h2><p>Enter the public URL you want to analyze.</p></div></div>
      <label className="field-label" htmlFor="website-url">WEBSITE URL</label><div className="url-field"><Globe2 size={18} /><input id="website-url" value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && url.trim() && !loading) runAudit(); }} placeholder="https://yourwebsite.com" /><span className="url-secure"><ShieldCheck size={14} /> Public URL</span></div>
      <div className="form-step form-step-two"><span>02</span><div><h2>Choose your audit scope</h2><p>The first analyzer currently inspects the submitted page&apos;s HTML.</p></div></div>
      <div className="audit-types">{types.map(({ name, desc, icon: Icon }) => <button key={name} type="button" className={`audit-type ${type === name ? "audit-type-active" : ""}`} onClick={() => setType(name)}><span className="type-icon"><Icon size={18} /></span><span><strong>{name}</strong><small>{desc}</small></span><span className="type-radio" /></button>)}</div>
      <div className="form-footer"><span><ShieldCheck size={15} /> No account required to get started</span><button className="primary-button" onClick={runAudit} disabled={loading || !url.trim()}>{loading ? "Analyzing website…" : "Run website analysis"} <ArrowRight size={16} /></button></div>
      {error && <div className="analysis-error" role="alert">{error}</div>}
      {loading && <div className="analysis-loading"><span className="loading-pulse" /> Fetching the public page and checking its HTML…</div>}
      {result && <div className="analysis-results">
        <div className="results-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> ANALYSIS COMPLETE</div><h2>{result.page.title || "Untitled page"}</h2><p>{result.url}</p></div><span className="result-count">{result.findings.length} findings</span></div>
        <div className="page-facts">
          <div><strong>{result.page.h1Count}</strong><span>H1 headings</span></div><div><strong>{result.page.imageCount}</strong><span>Images</span></div><div><strong>{result.page.imagesMissingAlt}</strong><span>No alt attribute</span></div><div><strong>{result.page.imagesEmptyAltProductContext}</strong><span>Product-detail candidates</span></div><div><strong>{result.page.imagesEmptyAltContentContext}</strong><span>Blog / collection / navigation</span></div><div><strong>{result.page.imagesEmptyAltLikelyDecorative}</strong><span>Likely decorative</span></div><div><strong>{result.page.imagesEmptyAltManualReview}</strong><span>Manual image review</span></div><div><strong>{result.page.primaryCtaCount}</strong><span>Primary CTAs</span></div><div><strong>{result.page.secondaryCtaCount}</strong><span>Secondary CTAs</span></div><div><strong>{result.page.linkCount}</strong><span>Links</span></div><div><strong>{result.page.formCount}</strong><span>Forms</span></div>
        </div>
        <EvidenceExplorer page={result.page} />
        <div className="findings-list">{result.findings.length ? result.findings.map(item => <article className="finding-card" key={item.id}><div className="finding-top"><span className="finding-category">{item.category}</span><span className={`severity severity-${item.severity.toLowerCase()}`}>{item.severity}</span></div><h3>{item.title}</h3><p className="finding-evidence"><strong>Observed evidence:</strong> {item.evidence}</p><p><strong>Recommendation:</strong> {item.recommendation}</p><div className="finding-meta"><span>{item.status}</span><span>Confidence: {item.confidence}</span></div></article>) : <p>No issues were detected by these initial checks. This does not mean the page is fully optimized.</p>}</div>
        <p className="analysis-disclaimer"><ShieldCheck size={15} /> {result.note}</p>
      </div>}
      <div className="coming-note"><Clock3 size={14} /> Static HTML inspection only. JavaScript-rendered content and visual/mobile behavior are not yet assessed.</div>
    </div>
  </div>;
}

function EmptySection({ section }: { section: Section }) {
  const copy: Record<Section, [string, string]> = {
    "Audit history": ["Your audit history starts here", "Completed website audits will be saved here so you can revisit findings and compare improvements."],
    "Findings": ["No findings to review yet", "Once you run an audit, observed issues and potential friction points will be organized here by priority."],
    "Reports": ["Your reports will live here", "Turn completed audits into clear, shareable reports with evidence and prioritized recommendations."],
    "Overview": ["Nothing here yet", "Start with your first audit."], "New audit": ["Start an audit", "Enter a website URL to begin."]
  };
  return <div className="page-content inner-page"><div className="eyebrow"><span className="eyebrow-line" /> WORKSPACE</div><h1>{section === "Audit history" ? <>Audit <span>history.</span></> : <>{section.split(" ")[0]} <span>{section.split(" ").slice(1).join(" ") || "workspace"}.</span></>}</h1><p className="page-subtitle">{copy[section][1]}</p><div className="placeholder-panel"><div className="placeholder-icon"><BarChart3 size={24} /></div><h2>{copy[section][0]}</h2><p>{copy[section][1]}</p></div></div>;
}

export default function Home() {
  const [active, setActive] = useState<Section>("Overview"); const [menuOpen, setMenuOpen] = useState(false);
  return <div className="app-shell"><Sidebar active={active} onNavigate={setActive} open={menuOpen} onClose={() => setMenuOpen(false)} />
    <main className="main-area"><header className="topbar"><div className="topbar-left"><button className="icon-button menu-trigger" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={19} /></button><div className="breadcrumb">Workspace <span>/</span> <strong>{active}</strong></div></div>
      <div className="topbar-right"><div className="topbar-status"><span className="status-dot" /> <span>Workspace ready</span></div><button className="icon-button" aria-label="Search"><Search size={18} /></button><button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><i /></button><div className="user-avatar">M</div></div></header>
      {active === "Overview" ? <Overview onStart={() => setActive("New audit")} /> : active === "New audit" ? <NewAudit /> : <EmptySection section={active} />}
      <footer className="app-footer"><span>© 2026 Eizora Labs</span><span>We build. We improve. We grow.</span><span>CRO Studio <b>·</b> v0.1.0</span></footer>
    </main>
  </div>;
}
