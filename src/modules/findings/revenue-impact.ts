import { FindingCategory, FindingSeverity, PageTemplateType, RevenueImpactTier } from "../audits/audit.types";

export interface RevenueImpactAssessment {
  tier: RevenueImpactTier;
  score: number; // 0 - 100
  explanation: string;
}

export class RevenueImpactEngine {
  /**
   * Evaluates the direct revenue and commercial impact of an SEO finding in a Shopify storefront.
   * Ranks issues by commercial value rather than arbitrary technical severity.
   */
  public static assess(params: {
    ruleId: string;
    template: PageTemplateType;
    category: FindingCategory;
    severity: FindingSeverity;
    url: string;
  }): RevenueImpactAssessment {
    const { ruleId, template, category, severity } = params;

    // 1. Template commercial weighting
    let templateMultiplier = 1.0;
    let templateLabel = "general page";

    switch (template) {
      case "product":
        templateMultiplier = 1.8;
        templateLabel = "product purchase page";
        break;
      case "collection":
        templateMultiplier = 1.9;
        templateLabel = "high-intent category collection page";
        break;
      case "homepage":
        templateMultiplier = 1.4;
        templateLabel = "storefront homepage";
        break;
      case "article":
      case "blog":
        templateMultiplier = 0.7;
        templateLabel = "content marketing blog";
        break;
      case "page":
        templateMultiplier = 0.35;
        templateLabel = "standard info/policy page";
        break;
      default:
        templateMultiplier = 0.7;
        templateLabel = "page";
        break;
    }

    // 2. Base commercial damage for specific rule types
    let baseScore = 40;
    let explanation = "General SEO observation with moderate commercial influence.";

    // Rule-specific revenue risks
    if (ruleId === "TECH-ROBOTS-DISALLOW-ALL") {
      baseScore = 100;
      explanation = "CATASTROPHIC: Entire storefront is blocked from search crawlers. Organic traffic and search revenue are completely shut off.";
    } else if (ruleId === "TECH-HTTP-5XX") {
      baseScore = 95;
      explanation = `Storefront server error on ${templateLabel}. Customers cannot view products or complete checkout.`;
    } else if (ruleId.includes("NOINDEX")) {
      baseScore = template === "product" || template === "collection" ? 95 : 45;
      explanation = `Direct de-indexing of ${templateLabel}. Google is blocked from ranking this money-making page.`;
    } else if (ruleId.includes("CANONICAL")) {
      if (template === "collection") {
        baseScore = 92;
        explanation = "High revenue risk: Collection canonical errors lead Google to rank the wrong filtered URLs or drop category pages from rankings.";
      } else if (template === "product") {
        baseScore = 88;
        explanation = "High revenue risk: Product canonical mismatch can dilute product rankings or cause variant cannibalization in SERPs.";
      } else {
        baseScore = 40;
        explanation = "Canonical tag issue on non-commercial page.";
      }
    } else if (ruleId === "PERF-LCP-SLOW" || ruleId.includes("LCP")) {
      if (template === "product") {
        baseScore = 90;
        explanation = "Critical conversion driver: Product page LCP directly controls buyer bounce rate. Every 1s delay reduces Shopify conversions by ~7%.";
      } else if (template === "collection" || template === "homepage") {
        baseScore = 75;
        explanation = "High commercial impact: Slow primary visual load increases bounce rate on entry pages.";
      } else {
        baseScore = 35;
        explanation = "LCP delay on secondary content page.";
      }
    } else if (ruleId.includes("SCHEMA-PRODUCT") || ruleId.includes("SCHEMA-OFFER")) {
      baseScore = 82;
      explanation = "Direct organic sales loss: Missing Product/Offer schema forfeits Google Shopping rich snippets, stock status, and price display in search results.";
    } else if (ruleId === "ONPAGE-TITLE-MISSING") {
      baseScore = template === "product" || template === "collection" ? 85 : 40;
      explanation = `Missing title tag on ${templateLabel} forfeits primary keyword ranking and clickable search snippet.`;
    } else if (ruleId === "ONPAGE-HEADING-H1-MISSING") {
      baseScore = template === "product" || template === "collection" ? 75 : 35;
      explanation = `Missing primary H1 heading on ${templateLabel} weakens main topical relevance signal.`;
    } else if (ruleId === "ONPAGE-DESC-MISSING") {
      baseScore = template === "product" || template === "collection" ? 70 : 30;
      explanation = `Missing meta description reduces organic Click-Through Rate (CTR) in search results on ${templateLabel}.`;
    } else if (ruleId.includes("HTTP-4XX")) {
      baseScore = template === "product" || template === "collection" ? 85 : 30;
      explanation = `Broken 404 URL on ${templateLabel} loses active buyer traffic and wastes Google crawl equity.`;
    } else if (ruleId.includes("IMAGE-ALT")) {
      baseScore = template === "product" ? 50 : 20;
      explanation = template === "product"
        ? "Product images without alt text lose Google Image Search traffic, which drives visually driven e-commerce discovery."
        : "Low commercial impact: Missing alt text on non-commercial image.";
    } else if (ruleId.includes("TIMEOUT") || ruleId.includes("PAGE-FETCH")) {
      baseScore = template === "product" || template === "collection" ? 80 : 45;
      explanation = `Automated crawler timed out fetching ${templateLabel}. Requires live retest to verify tags.`;
    } else {
      // Fallback based on severity and template
      switch (severity) {
        case "critical":
          baseScore = 75;
          break;
        case "high":
          baseScore = 55;
          break;
        case "medium":
          baseScore = 35;
          break;
        case "low":
        case "info":
          baseScore = 15;
          break;
      }
    }

    // Apply template multiplier
    const finalScore = Math.min(100, Math.max(5, Math.round(baseScore * (template === "product" || template === "collection" ? 1.0 : templateMultiplier))));

    let tier: RevenueImpactTier = "low";
    if (finalScore >= 80) {
      tier = "critical";
    } else if (finalScore >= 60) {
      tier = "high";
    } else if (finalScore >= 35) {
      tier = "medium";
    } else {
      tier = "low";
    }

    return {
      tier,
      score: finalScore,
      explanation,
    };
  }
}
