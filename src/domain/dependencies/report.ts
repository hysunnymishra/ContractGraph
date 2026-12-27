import type { Change, Comparison } from "../openapi/types";
import { analyzeImpact } from "./impact";
import type { DependencyGraph } from "./model";

export function recommendations(change: Change): string[] {
  const rule = change.ruleId;
  if (rule === "response.property.remove") return ["Identify registered field consumers.", "Review missing-property handling.", "Verify any documented replacement field.", "Add regression coverage."];
  if (rule === "request.property.required.add" || rule === "request.required") return ["Identify affected request builders.", "Update payload construction.", "Validate required-field handling."];
  if (/\.(type|enum)\./.test(rule)) return ["Review parsing and serialization logic.", "Validate conversion behavior.", "Update contract tests."];
  return ["Review the contract finding with the component owner.", "Validate affected behavior with regression tests."];
}

// Free-form evidence, descriptions and raw schema values are deliberately excluded.
// Labels are sanitized for common credential formats. Preview before sharing.
export function sanitizeLabel(value: string): string {
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/i.test(value)) return "[redacted]";
  return value.replace(/\b(?:https?|postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/[^\s]+/gi, "[redacted URL]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[redacted]")
    .replace(/\b(?:sb_(?:secret|publishable)_|gh[pousr]_|github_pat_|sk-|AKIA)[A-Za-z0-9_-]{12,}\b/g, "[redacted]")
    .replace(/\b(?:password|passwd|secret|token|api[_-]?key|access[_-]?key)\s*[:=]\s*["']?[^\s,;]+/gi, "[redacted]")
    .replace(/\bBearer\s+\S+/gi, "[redacted]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted email]")
    .replace(/[\r\n\x00-\x1f]/g, " ").slice(0, 120);
}

export function createImpactReport(graph: DependencyGraph, comparison: Comparison, simulated = false) {
  const impacts = analyzeImpact(graph, comparison);
  const nodeRefs = new Map(graph.nodes.map((node, index) => [node.id, "node-" + (index + 1)]));
  const edgeRefs = new Map(graph.edges.map((edge, index) => [edge.id, "edge-" + (index + 1)]));
  return {
    mode: simulated ? "simulated" : "saved",
    api: sanitizeLabel(comparison.apiName), fromVersion: sanitizeLabel(comparison.fromVersion),
    toVersion: sanitizeLabel(comparison.toVersion), timestamp: sanitizeLabel(comparison.createdAt),
    findings: comparison.changes.map((finding, index) => ({
      reference: "finding-" + (index + 1), rule: /^[a-z][a-z0-9.]{0,80}$/.test(finding.ruleId) ? finding.ruleId : "unknown", classification: finding.compatibility,
      location: sanitizeLabel(finding.location), method: /^(get|put|post|delete|options|head|patch|trace)$/i.test(finding.method) ? finding.method.toUpperCase() : "",
      severity: finding.severity, remediation: recommendations(finding),
      impacts: impacts.filter((impact) => impact.finding.id === finding.id).map((impact) => ({
        reference: nodeRefs.get(impact.node.id), component: sanitizeLabel(impact.node.label),
        type: impact.node.type, criticality: impact.node.criticality || "UNSPECIFIED",
        direct: impact.direct, precision: impact.precision, evidenceStatus: impact.status,
        evidence: impact.evidence.map((edge) => ({ reference: edgeRefs.get(edge.id), source: nodeRefs.get(edge.source),
          target: nodeRefs.get(edge.target), status: edge.status })),
      })),
    })),
    limitations: ["Dependency evidence does not establish runtime failure.", "Missing registrations can hide impact.",
      "Raw contracts, free-form evidence and ownership details are excluded."],
  };
}
export function reportMarkdown(report: ReturnType<typeof createImpactReport>): string {
  const line = (value: string) => value.replace(/[\\`*_{}\[\]<>#|]/g, "\\$&");
  return ["# ContractGraph impact report", "", "Mode: " + report.mode,
    "API: " + line(report.api), "Versions: " + line(report.fromVersion) + " → " + line(report.toVersion),
    "Timestamp: " + report.timestamp, "", ...report.findings.flatMap((finding) => [
      "## " + finding.reference + " · " + line(finding.rule), "",
      finding.classification + " · " + finding.severity, "Location: " + line(finding.method + " " + finding.location), "",
      ...finding.impacts.map((impact) => "- " + line(impact.component) + " · " + impact.criticality +
        " · " + (impact.direct ? "direct" : "indirect") + " · " + impact.evidenceStatus +
        " · " + impact.evidence.map((edge) => edge.reference).join(", ")),
      ...finding.remediation.map((action) => "- " + action), "",
    ]), "## Limitations", ...report.limitations.map((item) => "- " + item)].join("\n");
}
