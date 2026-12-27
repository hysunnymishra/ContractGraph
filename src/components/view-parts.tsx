"use client";

import Link from "next/link";
import { ArrowRight, FileJson, GitPullRequest, Plus, RefreshCw } from "lucide-react";
import type { Activity, ApiStatus } from "@/domain/catalog";

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(value));
}
export function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(value)) + " UTC";
}
export function StatusBadge({ status }: { status: ApiStatus }) {
  return <span className={"status-badge " + status.toLowerCase()}><span />{status}</span>;
}
export function PageHeading({ title, description, action, actionDisabled, demo }: {
  title: string; description: string; action?: () => void; actionDisabled?: boolean; demo?: boolean;
}) {
  return <div className="page-heading">
    <div><div className="heading-line"><h1>{title}</h1>{demo && <span className="demo-badge"><span /> Demo data</span>}</div>
      <p>{description}</p></div>
    {action && <button className="button primary" disabled={actionDisabled} onClick={action}><Plus size={17} /> Add API</button>}
  </div>;
}
export function ActivityIcon({ kind }: { kind: Activity["kind"] }) {
  const Icon = kind === "Breaking change" ? GitPullRequest : kind === "Schema updated" ? RefreshCw : FileJson;
  return <span className={"activity-icon " + (kind === "Breaking change" ? "red" : kind === "Schema updated" ? "blue" : "gray")}><Icon size={17} /></span>;
}
export function ActivityList({ items }: { items: Activity[] }) {
  if (!items.length) return <div className="empty-inline"><FileJson size={24} /><strong>No activity yet</strong><p>Register an API to start your workspace history.</p></div>;
  return <div className="activity-list">{items.map((item) => <div className="activity-row" key={item.id}>
    <ActivityIcon kind={item.kind} />
    <div className="activity-copy"><strong>{item.apiName}</strong><span>{item.detail}</span></div>
    <div className="activity-meta"><span className={"event-badge " + (item.kind === "Breaking change" ? "red" : item.kind === "Schema updated" ? "blue" : "gray")}>{item.kind}</span>
      <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time></div>
  </div>)}</div>;
}
export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link className="text-link" href={href}>{children}<ArrowRight size={15} /></Link>;
}
