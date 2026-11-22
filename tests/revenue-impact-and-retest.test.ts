import { describe, it, expect } from "vitest";
import { RevenueImpactEngine } from "../src/modules/findings/revenue-impact";
import { SeoOrchestrator } from "../src/modules/seo/seo.orchestrator";
import { ExtractedPageData } from "../src/modules/audits/audit.types";

describe("Revenue Impact Engine & Verification State Integration", () => {
  it("prioritizes collection and product page canonical errors over legal page issues", () => {
    // Collection canonical issue
    const collectionCanonical = RevenueImpactEngine.assess({
      ruleId: "TECH-CANONICAL-MISSING",
      template: "collection",
      category: "technical_seo",
      severity: "high",
      url: "https://store.myshopify.com/collections/shoes",
    });

    // Privacy policy broken link / alt text
    const policyImage = RevenueImpactEngine.assess({
      ruleId: "ONPAGE-IMG-NO-ALT",
      template: "page",
      category: "on_page_seo",
      severity: "medium",
      url: "https://store.myshopify.com/pages/privacy-policy",
    });

    expect(collectionCanonical.tier).toBe("critical");
    expect(collectionCanonical.score).toBeGreaterThan(80);

    expect(policyImage.tier).toBe("low");
    expect(policyImage.score).toBeLessThan(30);

    // Confirms collection issue has much higher revenue ranking
    expect(collectionCanonical.score).toBeGreaterThan(policyImage.score * 3);
  });

  it("prioritizes product page LCP as critical conversion driver", () => {
    const productLcp = RevenueImpactEngine.assess({
      ruleId: "PERF-LCP-SLOW",
      template: "product",
      category: "performance",
      severity: "high",
      url: "https://store.myshopify.com/products/leather-jacket",
    });

    expect(productLcp.tier).toBe("critical");
    expect(productLcp.score).toBeGreaterThanOrEqual(85);
    expect(productLcp.explanation).toContain("conversion");
  });

  it("does not fabricate missing meta tags on page timeout and sets COULD_NOT_VERIFY state", () => {
    const timedOutPage: ExtractedPageData = {
      requestedUrl: "https://store.myshopify.com/products/slow-product",
      finalUrl: "https://store.myshopify.com/products/slow-product",
      statusCode: 0,
      headers: {},
      crawlError: "Connection timed out after 10000ms",
      crawlTimestamp: new Date().toISOString(),
      template: "product",
      contentLengthBytes: 0,
      textContent: "",
      wordCount: 0,
      isAccessDeniedOrChallenge: false,
      headings: { h1: [], h2: [], h3: [], h4: [], h5: [], h6: [] },
      images: [],
      links: [],
      openGraph: {},
      jsonLd: [],
    };

    const findings = SeoOrchestrator.auditPage(timedOutPage);

    // Must return exactly 1 COULD_NOT_VERIFY finding and zero fake missing tag findings
    expect(findings.length).toBe(1);
    expect(findings[0].verificationStatus).toBe("COULD_NOT_VERIFY");
    expect(findings[0].ruleId).toBe("PAGE-FETCH-UNVERIFIED");
    expect(findings[0].title).toContain("Could Not Be Verified");

    // Ensure it did NOT infer missing title or missing meta description
    const hasFakeMissingTitle = findings.some((f) => f.ruleId === "ONPAGE-TITLE-MISSING");
    const hasFakeMissingDesc = findings.some((f) => f.ruleId === "ONPAGE-DESC-MISSING");
    expect(hasFakeMissingTitle).toBe(false);
    expect(hasFakeMissingDesc).toBe(false);
  });
});
