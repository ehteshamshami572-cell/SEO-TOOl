"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  EyeOff,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Code,
  Sparkles,
  RefreshCw,
  TrendingDown,
  ShieldAlert,
  ShieldCheck,
  HelpCircle,
} from "lucide-react";
import { Badge } from "../ui/badge";

export interface FindingItem {
  id: string;
  ruleId: string;
  category: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  title: string;
  description: string;
  impact: string;
  remediation: string;
  scoreImpact: number;
  url: string;
  template: string;
  elementSelector: string | null;
  evidence: Record<string, unknown> | null;
  confidence: string;
  verificationStatus?: "VERIFIED" | "COULD_NOT_VERIFY" | "INCONCLUSIVE";
  revenueImpact?: "critical" | "high" | "medium" | "low";
  revenueScore?: number;
  revenueExplanation?: string;
  status: string;
}

interface FindingsExplorerProps {
  auditId: string;
  findings: FindingItem[];
  selectedTemplate?: string | null;
  selectedUrl?: string | null;
  onClearFilter?: () => void;
}

export function FindingsExplorer({
  auditId,
  findings: initialFindings,
  selectedTemplate,
  selectedUrl,
  onClearFilter,
}: FindingsExplorerProps) {
  const [findings, setFindings] = useState<FindingItem[]>(initialFindings);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("all");
  const [selectedRevenue, setSelectedRevenue] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"revenue" | "severity">("revenue");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [retestingId, setRetestingId] = useState<string | null>(null);
  const [retestResult, setRetestResult] = useState<Record<string, { type: "success" | "warning" | "error"; message: string }>>({});

  // Update remediation status
  const handleStatusChange = async (findingId: string, newStatus: string) => {
    setUpdatingId(findingId);
    try {
      const res = await fetch(`/api/audits/${auditId}/findings/${findingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setFindings((prev) =>
          prev.map((f) => (f.id === findingId ? { ...f, status: newStatus } : f))
        );
      }
    } catch (err) {
      console.error("Failed to update status", err);
    } finally {
      setUpdatingId(null);
    }
  };

  // Live single-finding retest
  const handleRetestFinding = async (findingId: string) => {
    setRetestingId(findingId);
    setRetestResult((prev) => ({ ...prev, [findingId]: { type: "warning", message: "Fetching live URL and re-evaluating rule..." } }));

    try {
      const res = await fetch(`/api/audits/${auditId}/findings/${findingId}/retest`, {
        method: "POST",
      });
      const data = await res.json();

      if (data.fixed) {
        setFindings((prev) =>
          prev.map((f) => (f.id === findingId ? { ...f, status: "fixed", verificationStatus: "VERIFIED" } : f))
        );
        setRetestResult((prev) => ({
          ...prev,
          [findingId]: {
            type: "success",
            message: "Issue verified as RESOLVED on live site! Status marked as Fixed.",
          },
        }));
      } else if (data.verified) {
        setRetestResult((prev) => ({
          ...prev,
          [findingId]: {
            type: "error",
            message: data.message || "Rule re-evaluated: Issue is still detected on live page.",
          },
        }));
      } else {
        setRetestResult((prev) => ({
          ...prev,
          [findingId]: {
            type: "warning",
            message: data.message || "Could not verify live page (request timed out).",
          },
        }));
      }
    } catch (err) {
      setRetestResult((prev) => ({
        ...prev,
        [findingId]: {
          type: "error",
          message: "Retest request failed: " + (err instanceof Error ? err.message : String(err)),
        },
      }));
    } finally {
      setRetestingId(null);
    }
  };

  const categories = [
    { key: "all", label: "All Categories" },
    { key: "technical_seo", label: "Technical SEO" },
    { key: "on_page_seo", label: "On-Page SEO" },
    { key: "structured_data", label: "Structured Data" },
    { key: "performance", label: "Performance" },
  ];

  // Severity rank weights for sorting
  const severityRank: Record<string, number> = {
    critical: 5,
    high: 4,
    medium: 3,
    low: 2,
    info: 1,
  };

  // Filter findings
  const filtered = findings.filter((f) => {
    if (selectedCategory !== "all" && f.category !== selectedCategory) return false;
    if (selectedSeverity !== "all" && f.severity !== selectedSeverity) return false;
    if (selectedRevenue !== "all" && (f.revenueImpact || "low") !== selectedRevenue) return false;
    if (selectedTemplate && f.template !== selectedTemplate) return false;
    if (selectedUrl && f.url !== selectedUrl) return false;
    if (search) {
      const q = search.toLowerCase();
      const matchTitle = f.title.toLowerCase().includes(q);
      const matchRule = f.ruleId.toLowerCase().includes(q);
      const matchUrl = f.url.toLowerCase().includes(q);
      if (!matchTitle && !matchRule && !matchUrl) return false;
    }
    return true;
  });

  // Sort findings: Revenue Impact (Default) vs Severity
  filtered.sort((a, b) => {
    if (sortBy === "revenue") {
      const scoreA = a.revenueScore ?? (a.revenueImpact === "critical" ? 90 : a.revenueImpact === "high" ? 70 : 40);
      const scoreB = b.revenueScore ?? (b.revenueImpact === "critical" ? 90 : b.revenueImpact === "high" ? 70 : 40);
      if (scoreB !== scoreA) {
        return scoreB - scoreA;
      }
    }
    // Secondary or explicit sort by severity
    const sevA = severityRank[a.severity] || 0;
    const sevB = severityRank[b.severity] || 0;
    return sevB - sevA;
  });

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 mb-8">
      {/* Header with Title and Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-4 border-b border-gray-100 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-gray-900 text-lg">
              Evidence-Backed Findings ({filtered.length})
            </h3>
            <span className="text-[11px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
              Ranked by Revenue Impact
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Prioritizes commercial revenue risks (e.g. collection canonicals & product LCP) over generic severity scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Active filter pill if filtered by template or URL */}
          {(selectedTemplate || selectedUrl) && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              <span>Filter: {selectedTemplate || selectedUrl}</span>
              {onClearFilter && (
                <button
                  type="button"
                  onClick={onClearFilter}
                  className="font-bold hover:text-emerald-950 ml-1"
                >
                  ×
                </button>
              )}
            </div>
          )}

          {/* Sort By Toggle: Revenue vs Severity */}
          <div className="flex items-center bg-gray-100 p-0.5 rounded-lg border border-gray-200 text-xs">
            <button
              type="button"
              onClick={() => setSortBy("revenue")}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                sortBy === "revenue"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              Revenue Impact
            </button>
            <button
              type="button"
              onClick={() => setSortBy("severity")}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                sortBy === "severity"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              Severity
            </button>
          </div>

          {/* Search bar */}
          <div className="relative w-full sm:w-60">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search issues, URLs..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#008060]"
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs and Dropdowns */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-b border-gray-100">
        {/* Category Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setSelectedCategory(cat.key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                selectedCategory === cat.key
                  ? "bg-[#008060] text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Severity & Revenue Filters */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-gray-500 font-medium">Revenue Risk:</span>
            <select
              value={selectedRevenue}
              onChange={(e) => setSelectedRevenue(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-[#008060]"
            >
              <option value="all">All Risks</option>
              <option value="critical">Critical Revenue Risk</option>
              <option value="high">High Revenue Risk</option>
              <option value="medium">Medium Risk</option>
              <option value="low">Low Risk</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-gray-500 font-medium">Severity:</span>
            <select
              value={selectedSeverity}
              onChange={(e) => setSelectedSeverity(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-[#008060]"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical Only</option>
              <option value="high">High Only</option>
              <option value="medium">Medium Only</option>
              <option value="low">Low Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Findings List */}
      <div className="divide-y divide-gray-100 mt-2">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-gray-500 text-sm">
            No findings match the current filter selection.
          </div>
        ) : (
          filtered.map((item) => {
            const isExpanded = expandedId === item.id;
            const isRetesting = retestingId === item.id;
            const retestInfo = retestResult[item.id];
            const vStatus = item.verificationStatus || "VERIFIED";
            const revTier = item.revenueImpact || (item.severity === "critical" ? "critical" : "medium");

            return (
              <div key={item.id} className="py-4 hover:bg-gray-50/50 transition-colors rounded-xl px-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Revenue Impact Badge */}
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 border ${
                          revTier === "critical"
                            ? "bg-rose-50 text-rose-800 border-rose-200"
                            : revTier === "high"
                            ? "bg-orange-50 text-orange-800 border-orange-200"
                            : revTier === "medium"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        <TrendingDown className="w-3 h-3" />
                        Revenue Impact: {revTier.toUpperCase()}
                      </span>

                      {/* Technical Severity */}
                      <Badge variant={item.severity}>{item.severity}</Badge>

                      {/* Verification Status Badge */}
                      {vStatus === "COULD_NOT_VERIFY" ? (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                          <HelpCircle className="w-3 h-3 text-amber-700" />
                          Could Not Verify (Timeout)
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3 text-emerald-600" />
                          Verified Live
                        </span>
                      )}

                      <span className="text-[11px] font-mono text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                        {item.ruleId}
                      </span>
                      <span className="text-xs text-gray-500 capitalize">
                        {item.template} template
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-gray-900">{item.title}</h4>
                    <p className="text-xs text-gray-600 leading-relaxed">{item.description}</p>

                    {/* Affected URL with link */}
                    <div className="text-xs text-gray-500 truncate flex items-center gap-1 pt-0.5">
                      <span className="font-medium text-gray-700">Affected URL:</span>
                      <code className="text-[11px] text-gray-800 font-mono truncate max-w-md bg-gray-100 px-1 rounded">
                        {item.url}
                      </code>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gray-400 hover:text-gray-700 ml-0.5"
                        title="Open live storefront page"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    {/* Retest notification banner */}
                    {retestInfo && (
                      <div
                        className={`text-xs p-2 rounded-lg border font-medium mt-2 flex items-center gap-2 ${
                          retestInfo.type === "success"
                            ? "bg-emerald-50 text-emerald-900 border-emerald-300"
                            : retestInfo.type === "error"
                            ? "bg-rose-50 text-rose-900 border-rose-300"
                            : "bg-amber-50 text-amber-900 border-amber-300"
                        }`}
                      >
                        {retestInfo.type === "success" ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        )}
                        <span>{retestInfo.message}</span>
                      </div>
                    )}
                  </div>

                  {/* Actions Column: Retest Live Button, Status Selector, Expand Toggle */}
                  <div className="flex sm:flex-col items-end gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isRetesting}
                      onClick={() => handleRetestFinding(item.id)}
                      className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-gray-900 text-white hover:bg-black transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                      title="Fetch live URL and re-verify this specific issue immediately"
                    >
                      <RefreshCw className={`w-3 h-3 ${isRetesting ? "animate-spin text-emerald-400" : ""}`} />
                      {isRetesting ? "Testing..." : "Retest Live"}
                    </button>

                    <select
                      value={item.status}
                      disabled={updatingId === item.id}
                      onChange={(e) => handleStatusChange(item.id, e.target.value)}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg border focus:outline-none ${
                        item.status === "fixed"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                          : item.status === "ignored"
                          ? "bg-gray-100 text-gray-600 border-gray-300"
                          : item.status === "in_progress"
                          ? "bg-blue-50 text-blue-800 border-blue-300"
                          : "bg-amber-50 text-amber-800 border-amber-300"
                      }`}
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="fixed">Fixed</option>
                      <option value="ignored">Ignored</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="text-xs font-medium text-[#008060] hover:text-[#004c3f] flex items-center gap-0.5 mt-0.5"
                    >
                      {isExpanded ? (
                        <>
                          Hide Details <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          Evidence & Fix <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Details Section */}
                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-gray-100 bg-gray-50/80 rounded-xl p-4 text-xs space-y-3">
                    {/* Revenue Impact Explanation */}
                    {item.revenueExplanation && (
                      <div className="bg-rose-50/50 border border-rose-200/60 p-2.5 rounded-lg">
                        <strong className="text-rose-900 block font-semibold mb-0.5">
                          Commercial / Revenue Risk:
                        </strong>
                        <p className="text-rose-800">{item.revenueExplanation}</p>
                      </div>
                    )}

                    <div>
                      <strong className="text-gray-900 block font-semibold mb-0.5">
                        Impact on Search & UX:
                      </strong>
                      <p className="text-gray-700">{item.impact}</p>
                    </div>

                    <div>
                      <strong className="text-gray-900 block font-semibold mb-0.5 text-[#008060]">
                        Recommended Remediation:
                      </strong>
                      <p className="text-gray-800 bg-emerald-50/60 p-2.5 rounded-lg border border-emerald-200 font-medium">
                        {item.remediation}
                      </p>
                    </div>

                    {item.elementSelector && (
                      <div>
                        <strong className="text-gray-900 block font-semibold mb-0.5">
                          Target DOM Selector:
                        </strong>
                        <code className="text-[11px] bg-white px-2 py-1 rounded border border-gray-200 font-mono text-gray-800">
                          {item.elementSelector}
                        </code>
                      </div>
                    )}

                    {item.evidence && Object.keys(item.evidence).length > 0 && (
                      <div>
                        <strong className="text-gray-900 block font-semibold mb-0.5 flex items-center gap-1">
                          <Code className="w-3.5 h-3.5 text-gray-500" />
                          Observed Evidence (Live Verification Context):
                        </strong>
                        <pre className="text-[11px] bg-gray-900 text-emerald-300 p-3 rounded-lg overflow-x-auto font-mono">
                          {JSON.stringify(item.evidence, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
