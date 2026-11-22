"use client";

import React, { useState } from "react";
import { Gauge, Zap, Smartphone, Monitor, Code, AlertTriangle, ShoppingCart, ArrowUpRight, TrendingDown } from "lucide-react";
import { Badge } from "../ui/badge";

export interface MetricItem {
  id?: string;
  url?: string;
  strategy: string;
  performanceScore: number | null;
  fcpMs: number | null;
  lcpMs: number | null;
  cls: number | null;
  tbtMs: number | null;
  speedIndexMs: number | null;
  fieldLcpMs?: number | null;
  fieldCls?: number | null;
  fieldInpMs?: number | null;
  thirdPartyScriptsCount: number;
  thirdPartyTransferBytes: number;
  rawDiagnostics?: string | null;
}

interface PageSpeedDashboardProps {
  metric?: MetricItem | null;
  metrics?: MetricItem[] | null;
}

export function PageSpeedDashboard({ metric, metrics }: PageSpeedDashboardProps) {
  const allMetrics: MetricItem[] = metrics && metrics.length > 0 ? metrics : metric ? [metric] : [];
  const [selectedIndex, setSelectedIndex] = useState(0);

  if (allMetrics.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 mb-8 text-center">
        <Gauge className="w-8 h-8 text-gray-300 mx-auto mb-2" />
        <h4 className="font-semibold text-gray-800 text-sm">Google PageSpeed Not Configured</h4>
        <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
          To run Core Web Vitals and Lighthouse audits, provide a valid GOOGLE_PAGESPEED_API_KEY in your environment configuration.
        </p>
      </div>
    );
  }

  const currentMetric = allMetrics[selectedIndex] || allMetrics[0];

  const getCwvStatus = (metricName: "lcp" | "cls" | "tbt", value: number | null) => {
    if (value === null) return { status: "unknown", color: "text-gray-400", bg: "bg-gray-50 border-gray-200" };

    if (metricName === "lcp") {
      if (value <= 2500) return { status: "Good", color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" };
      if (value <= 4000) return { status: "Needs Work", color: "text-amber-600", bg: "bg-amber-50 border-amber-200" };
      return { status: "Poor", color: "text-red-600", bg: "bg-red-50 border-red-200" };
    }

    if (metricName === "cls") {
      if (value <= 0.1) return { status: "Good", color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" };
      if (value <= 0.25) return { status: "Needs Work", color: "text-amber-600", bg: "bg-amber-50 border-amber-200" };
      return { status: "Poor", color: "text-red-600", bg: "bg-red-50 border-red-200" };
    }

    if (metricName === "tbt") {
      if (value <= 200) return { status: "Good", color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" };
      if (value <= 600) return { status: "Needs Work", color: "text-amber-600", bg: "bg-amber-50 border-amber-200" };
      return { status: "Poor", color: "text-red-600", bg: "bg-red-50 border-red-200" };
    }

    return { status: "Good", color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" };
  };

  const lcpStatus = getCwvStatus("lcp", currentMetric.lcpMs);
  const clsStatus = getCwvStatus("cls", currentMetric.cls);
  const tbtStatus = getCwvStatus("tbt", currentMetric.tbtMs);
  const thirdPartyKb = Math.round((currentMetric.thirdPartyTransferBytes || 0) / 1024);

  const isProductPage = currentMetric.url?.includes("/products/") || false;
  const lcpSec = currentMetric.lcpMs ? currentMetric.lcpMs / 1000 : null;

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-6 mb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-100 gap-3">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-amber-500" />
          <div>
            <h3 className="font-bold text-gray-900 text-base">
              Core Web Vitals & Conversion Speed Audit
            </h3>
            <p className="text-xs text-gray-500">
              Evaluated on {currentMetric.strategy === "mobile" ? "Mobile Viewport (Moto G4 emulation)" : "Desktop Viewport"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="neutral" className="capitalize flex items-center gap-1">
            {currentMetric.strategy === "mobile" ? (
              <Smartphone className="w-3 h-3" />
            ) : (
              <Monitor className="w-3 h-3" />
            )}
            {currentMetric.strategy} Strategy
          </Badge>
        </div>
      </div>

      {/* Multiple URL Tabs: Homepage vs Product Pages */}
      {allMetrics.length > 1 && (
        <div className="flex items-center gap-2 pt-3 pb-2 border-b border-gray-100 overflow-x-auto">
          <span className="text-xs font-semibold text-gray-500 mr-1">Evaluated URLs:</span>
          {allMetrics.map((m, idx) => {
            const isProd = m.url?.includes("/products/");
            const isSelected = selectedIndex === idx;
            return (
              <button
                key={m.id || idx}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                  isSelected
                    ? "bg-[#008060] text-white shadow-xs"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {isProd ? <ShoppingCart className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
                {isProd ? "Product Page (High Purchase Impact)" : "Homepage (Entry)"}
              </button>
            );
          })}
        </div>
      )}

      {/* E-Commerce Product Page LCP Focus Callout */}
      {isProductPage && (
        <div className="mt-4 p-4 rounded-xl bg-gradient-to-r from-emerald-50/70 to-teal-50/70 border border-emerald-200/80">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-emerald-600 text-white shrink-0">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-emerald-950">
                  Product Page Core Web Vitals (The Conversion Zone)
                </h4>
                <span className="text-[10px] font-bold bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full">
                  High Revenue Sensitivity
                </span>
              </div>
              <p className="text-xs text-emerald-900/90 mt-1 leading-relaxed">
                Most SEO tools only test the homepage, but <strong>product pages are where shoppers make purchase decisions</strong>. 
                Google and Amazon benchmarks confirm that <strong>every 1-second delay in product page LCP reduces conversion rates by ~7%</strong>.
              </p>
              {lcpSec && lcpSec > 2.5 && (
                <div className="mt-2 text-xs font-semibold text-amber-900 flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5 text-amber-700" />
                  <span>
                    Current Product LCP ({lcpSec.toFixed(2)}s) exceeds Google&apos;s 2.5s threshold — Estimated ~{Math.min(30, Math.round((lcpSec - 2.5) * 7))}% mobile conversion leakage.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CWV Gauges Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5">
        {/* LCP */}
        <div className={`p-4 rounded-xl border ${lcpStatus.bg}`}>
          <div className="flex justify-between items-start">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-700 block">
                Largest Contentful Paint (LCP)
              </span>
              <span className="text-[10px] text-gray-500">
                {isProductPage ? "Product Hero Image / Buy Box" : "Above-The-Fold Banner"}
              </span>
            </div>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${lcpStatus.color} bg-white shadow-xs`}>
              {lcpStatus.status}
            </span>
          </div>
          <div className="flex items-baseline gap-1 mt-2">
            <span className={`text-3xl font-extrabold ${lcpStatus.color}`}>
              {lcpSec ? lcpSec.toFixed(2) : "—"}
            </span>
            <span className="text-xs font-medium text-gray-500">seconds</span>
          </div>
          <p className="text-[11px] text-gray-600 mt-2">
            Google Target: <strong>≤ 2.5s</strong> | Direct conversion driver
          </p>
        </div>

        {/* CLS */}
        <div className={`p-4 rounded-xl border ${clsStatus.bg}`}>
          <div className="flex justify-between items-start">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-700 block">
                Cumulative Layout Shift (CLS)
              </span>
              <span className="text-[10px] text-gray-500">Visual Stability Rating</span>
            </div>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${clsStatus.color} bg-white shadow-xs`}>
              {clsStatus.status}
            </span>
          </div>
          <div className="flex items-baseline gap-1 mt-2">
            <span className={`text-3xl font-extrabold ${clsStatus.color}`}>
              {currentMetric.cls !== null ? currentMetric.cls : "—"}
            </span>
          </div>
          <p className="text-[11px] text-gray-600 mt-2">
            Google Target: <strong>≤ 0.1</strong> | Prevents accidental clicks
          </p>
        </div>

        {/* TBT */}
        <div className={`p-4 rounded-xl border ${tbtStatus.bg}`}>
          <div className="flex justify-between items-start">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-700 block">
                Total Blocking Time (TBT)
              </span>
              <span className="text-[10px] text-gray-500">Main Thread Responsiveness</span>
            </div>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${tbtStatus.color} bg-white shadow-xs`}>
              {tbtStatus.status}
            </span>
          </div>
          <div className="flex items-baseline gap-1 mt-2">
            <span className={`text-3xl font-extrabold ${tbtStatus.color}`}>
              {currentMetric.tbtMs !== null ? currentMetric.tbtMs : "—"}
            </span>
            <span className="text-xs font-medium text-gray-500">ms</span>
          </div>
          <p className="text-[11px] text-gray-600 mt-2">
            Google Target: <strong>≤ 200ms</strong> | App JavaScript delay
          </p>
        </div>
      </div>

      {/* Diagnostics / Third-party Overhead */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 pt-4 border-t border-gray-100">
        <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
          <div className="flex items-center gap-2 mb-2">
            <Code className="w-4 h-4 text-[#008060]" />
            <span className="text-xs font-semibold text-gray-800 uppercase tracking-wider">
              Third-Party App JavaScript Impact
            </span>
          </div>
          <p className="text-xs text-gray-600">
            Detected <strong>{currentMetric.thirdPartyScriptsCount}</strong> third-party script origins transferring approximately{" "}
            <strong>{thirdPartyKb} KB</strong> of payload to the browser.
          </p>
        </div>

        <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
          <div className="flex items-center gap-2 mb-2">
            <Gauge className="w-4 h-4 text-blue-600" />
            <span className="text-xs font-semibold text-gray-800 uppercase tracking-wider">
              Evaluated Target URL
            </span>
          </div>
          <p className="text-xs text-gray-700 font-mono truncate">
            {currentMetric.url || "Storefront Default"}
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 mt-2">
            <div>FCP: <strong>{currentMetric.fcpMs ? `${(currentMetric.fcpMs / 1000).toFixed(2)}s` : "—"}</strong></div>
            <div>Speed Index: <strong>{currentMetric.speedIndexMs ? `${(currentMetric.speedIndexMs / 1000).toFixed(2)}s` : "—"}</strong></div>
          </div>
        </div>
      </div>
    </div>
  );
}
