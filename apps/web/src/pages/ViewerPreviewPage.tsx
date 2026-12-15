import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BarChart3, Car, CircleDollarSign, Lock, Search, ShieldCheck, Users, Zap } from "lucide-react";
import { openRtaAssistant } from "@rta/assistant-ui";
import { useAuth } from "../auth/AuthContext";
import { api } from "../lib/api";
import { Link, useNavigation } from "../router/Navigation";
import { PageSkeleton, ViewerOverview } from "./OverviewPage";
import "./viewer-preview.css";

type Section = { key: string; title: string; description: string; columns: string[]; rows: string[][] };
type Preview = { label: string; currency: string; metrics: { leads: number; qualified: number; funded: number; revenue: number; grossProfit: number; commission: number; team: number; target: number }; stages: { stage: string; count: number }[]; sections: Section[] };
const money = (value: number) => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(value);
const groupByPage: Record<string, string[]> = {
  "leads": ["leads"], "sales": ["sales"], "appointments": ["appointments"], "follow-ups": ["follow-ups"], "inbox": ["inbox"],
  "my-day": ["appointments", "follow-ups", "inbox"], "my-performance": ["targets", "commissions"], "va-operations": ["team", "appointments", "follow-ups", "inbox"],
  "commissions": ["commissions"], "targets": ["targets"], "analytics": ["leads", "sales", "targets"], "performance-board": ["targets", "sales", "leads"],
  "team": ["team"], "audit": ["audit"], "acquisition": ["acquisition"], "scraping-results": ["acquisition"],
};
const walkthrough = [
  ["Lead pipeline", "/app/leads", "See how a customer inquiry becomes a qualified opportunity."],
  ["Customer operations", "/app/my-day", "Follow appointment scheduling, follow-ups and team handoffs."],
  ["Sales workspace", "/app/sales", "Explore deal submission, funding and commission calculations."],
  ["Analytics", "/app/analytics", "Review calculated pipeline and sales performance."],
  ["Team overview", "/app/team", "Understand administrator, employee and virtual assistant responsibilities."],
  ["Scraping results", "/app/acquisition", "See examples of the vehicle acquisition lifecycle."],
] as const;

function PreviewTable({ section }: { section: Section }) {
  const [search, setSearch] = useState("");
  const rows = section.rows.filter(row => row.join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  return <article className="surface viewer-demo-table">
    <div className="surface-head"><div><span>SAMPLE RECORDS · READ ONLY</span><h3>{section.title}</h3><p>{section.description}</p></div></div>
    <label className="viewer-demo-search"><Search size={16} aria-hidden="true" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Filter sample records" aria-label={`Filter ${section.title}`} /></label>
    <div className="viewer-demo-scroll" tabIndex={0} role="region" aria-label={section.title}>
      <table><thead><tr>{section.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, i) => <td key={i}>{section.columns[i]?.includes("(CAD)") ? money(Number(cell)) : cell}</td>)}</tr>)}</tbody></table>
    </div>
    {!rows.length && <p className="empty-state">No sample records match your search.</p>}
  </article>;
}

export function ViewerPreviewPage() {
  const { user } = useAuth();
  const { path } = useNavigation();
  const key = path.split("/").at(-1) || "overview";
  const query = useQuery({ queryKey: ["viewer-preview", user?.id], queryFn: () => api<{ data: Preview }>("/dealership/viewer-preview", { signal: AbortSignal.timeout(30_000) }).then(result => result.data), staleTime: 5 * 60_000, retry: false });
  if (query.isLoading) return <PageSkeleton />;
  if (query.isError || !query.data) return <><section className="surface viewer-demo-notice" role="alert"><div><strong>Demo records are temporarily unavailable.</strong><p>Your personal vehicle tools remain available.</p></div><button className="filter-button" onClick={() => void query.refetch()}>Retry demo</button></section><ViewerOverview /></>;
  const data = query.data;
  const overview = key === "overview";
  const analytics = ["overview", "analytics", "performance-board", "my-performance"].includes(key);
  const sections = data.sections.filter(section => (groupByPage[key] ?? []).includes(section.key));
  const title = overview ? `Welcome${user?.firstName ? `, ${user.firstName}` : ""}.` : sections[0]?.title ?? "Dealership performance";
  return <div className="page-stack viewer-demo">
    <section className="surface viewer-demo-notice"><ShieldCheck size={22} aria-hidden="true" /><div><strong>Read-only portfolio demonstration</strong><p>All CRM, team, financial and scraping records here are fictional examples. Your own saved vehicles are separate. No operational changes can be made.</p></div><Lock size={18} aria-hidden="true" /></section>
    <section className="welcome-band workspace-overview-hero"><img src="/rta-dealership-showroom.webp" alt="" aria-hidden="true" width={2172} height={724} /><div className="workspace-overview-copy"><span><Zap size={12} /> DEALER FLOW · SYNTHETIC WORKSPACE</span><h2>{title}</h2><p>{overview ? "Explore the complete dealership workflow, from customer intake to funded sales and vehicle intelligence." : "Explore this part of the dealership workflow through safe sample records."}</p><div className="workspace-hero-actions"><button type="button" onClick={() => openRtaAssistant("Explain the synthetic example records on this page and what the workflow demonstrates.")}>Ask about demo data <ArrowRight size={14} /></button><Link to="/app/inventory">Explore vehicles <ArrowRight size={14} /></Link></div></div></section>
    {analytics && <><section className="kpi-grid viewer-demo-kpis">{[
      { label: "Pipeline leads", value: data.metrics.leads, icon: Users }, { label: "Funded deals", value: data.metrics.funded, icon: Car }, { label: "Gross profit", value: money(data.metrics.grossProfit), icon: CircleDollarSign }, { label: "Active team", value: data.metrics.team, icon: BarChart3 },
    ].map(({label,value,icon:Icon}) => <article className="surface viewer-demo-kpi" key={label}><Icon size={22} aria-hidden="true" /><span>{label}</span><strong>{value}</strong><small>Example data</small></article>)}</section>
    <section className="dashboard-grid"><article className="surface viewer-demo-chart"><h3>Lead pipeline distribution</h3>{data.stages.map(stage => <div className="viewer-demo-bar" key={stage.stage}><span>{stage.stage}</span><div role="meter" aria-label={stage.stage} aria-valuemin={0} aria-valuemax={data.metrics.leads} aria-valuenow={stage.count}><i style={{ width: `${stage.count / Math.max(1, data.metrics.leads) * 100}%` }} /></div><strong>{stage.count}</strong></div>)}</article><article className="surface viewer-demo-chart"><h3>Funded sales performance</h3><dl><div><dt>Revenue</dt><dd>{money(data.metrics.revenue)}</dd></div><div><dt>Commission</dt><dd>{money(data.metrics.commission)}</dd></div><div><dt>Funded target</dt><dd>{data.metrics.funded} / {data.metrics.target}</dd></div></dl></article></section></>}
    {overview && <section className="surface viewer-demo-guide"><div className="surface-head"><div><span>GUIDED PRODUCT TOUR</span><h3>Explore the workflow</h3></div></div><div className="viewer-demo-tour">{walkthrough.map(([label,to,description],index) => <Link key={to} to={to}><span>{String(index + 1).padStart(2,"0")}</span><div><strong>{label}</strong><p>{description}</p></div><ArrowRight size={16} /></Link>)}</div><p>Need deeper evaluation? <Link to="/request-access">Request approved access</Link>. Approval is required before any privileged operation.</p></section>}
    {sections.map(section => <PreviewTable key={section.key} section={section} />)}
  </div>;
}
