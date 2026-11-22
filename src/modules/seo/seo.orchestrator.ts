import { AuditFinding, ExtractedPageData } from "../audits/audit.types";
import { TechnicalSeoAuditor } from "./technical-seo.auditor";
import { OnPageSeoAuditor } from "./on-page-seo.auditor";
import { StructuredDataAuditor } from "./structured-data.auditor";
import { RobotsAnalysisResult } from "../crawler/robots.service";
import { SitemapDiscoveryResult } from "../crawler/sitemap.service";
import { RevenueImpactEngine } from "../findings/revenue-impact";

export class SeoOrchestrator {
  /**
   * Evaluates all SEO rules for a crawled page and site-level results
   */
  public static auditPage(page: ExtractedPageData): AuditFinding[] {
    // 0. Handle Unverified / Timeout States explicitly
    // Never infer missing meta description, missing canonical, or noindex from a timeout or failed connection
    if (page.crawlError || page.statusCode === 0) {
      const assessment = RevenueImpactEngine.assess({
        ruleId: "PAGE-FETCH-UNVERIFIED",
        template: page.template,
        category: "technical_seo",
        severity: page.template === "product" || page.template === "collection" ? "high" : "medium",
        url: page.finalUrl || page.requestedUrl,
      });

      return [
        {
          ruleId: "PAGE-FETCH-UNVERIFIED",
          category: "technical_seo",
          severity: page.template === "product" || page.template === "collection" ? "high" : "medium",
          title: "Page Could Not Be Verified (Fetch Failed or Timed Out)",
          description: `The crawler could not test this URL due to a network error: ${page.crawlError || "HTTP connection timed out after 10000ms"}. Automated tools must not infer missing titles, meta descriptions, or indexation rules from a timeout.`,
          impact: "Page could not be audited in this run. If customers or Googlebot also experience timeouts, this page will suffer major traffic and revenue drops.",
          remediation: "Check server response times, Shopify app latency, or CDN firewalls blocking automated inspection. Use the 'Retest Live' button to re-evaluate.",
          scoreImpact: 8,
          affectedUrl: page.finalUrl || page.requestedUrl,
          pageType: page.template,
          confidence: "high",
          verificationStatus: "COULD_NOT_VERIFY",
          revenueImpact: assessment.tier,
          revenueScore: assessment.score,
          revenueExplanation: assessment.explanation,
          evidence: {
            crawlError: page.crawlError || "Request timed out",
            statusCode: page.statusCode,
            requestedUrl: page.requestedUrl,
            status: "COULD_NOT_VERIFY",
          },
        },
      ];
    }

    const findings: AuditFinding[] = [];

    // 1. Technical SEO checks
    const techFindings = TechnicalSeoAuditor.auditPage(page);
    findings.push(...techFindings);

    // 2. On-Page SEO checks
    const onPageFindings = OnPageSeoAuditor.auditPage(page);
    findings.push(...onPageFindings);

    // 3. Structured Data checks
    const schemaFindings = StructuredDataAuditor.auditPage(page);
    findings.push(...schemaFindings);

    // Attach verificationStatus and Revenue Impact to every verified finding
    for (const f of findings) {
      if (!f.verificationStatus) {
        f.verificationStatus = "VERIFIED";
      }
      if (!f.revenueImpact || !f.revenueScore) {
        const assessment = RevenueImpactEngine.assess({
          ruleId: f.ruleId,
          template: f.pageType || page.template,
          category: f.category,
          severity: f.severity,
          url: f.affectedUrl,
        });
        f.revenueImpact = assessment.tier;
        f.revenueScore = assessment.score;
        f.revenueExplanation = assessment.explanation;
      }
    }

    return findings;
  }

  /**
   * Evaluates site-level rules (robots.txt, sitemaps)
   */
  public static auditSite(
    targetUrl: string,
    robotsResult?: RobotsAnalysisResult,
    sitemapResult?: SitemapDiscoveryResult
  ): AuditFinding[] {
    const findings = TechnicalSeoAuditor.auditSiteLevel(targetUrl, robotsResult, sitemapResult);

    for (const f of findings) {
      if (!f.verificationStatus) {
        f.verificationStatus = "VERIFIED";
      }
      if (!f.revenueImpact || !f.revenueScore) {
        const assessment = RevenueImpactEngine.assess({
          ruleId: f.ruleId,
          template: "homepage",
          category: f.category,
          severity: f.severity,
          url: f.affectedUrl,
        });
        f.revenueImpact = assessment.tier;
        f.revenueScore = assessment.score;
        f.revenueExplanation = assessment.explanation;
      }
    }

    return findings;
  }
}
