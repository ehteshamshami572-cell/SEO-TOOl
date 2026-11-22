import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { FetchService } from "@/modules/crawler/fetch.service";
import { HtmlExtractionService } from "@/modules/crawler/html-extraction.service";
import { SeoOrchestrator } from "@/modules/seo/seo.orchestrator";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string; findingId: string } }
) {
  try {
    const { id: auditId, findingId } = params;

    const finding = await prisma.finding.findUnique({
      where: { id: findingId },
    });

    if (!finding || finding.auditId !== auditId) {
      return NextResponse.json(
        { error: "Finding not found for this audit" },
        { status: 404 }
      );
    }

    const targetUrl = finding.url;
    logger.info("Executing live retest for finding", { findingId, ruleId: finding.ruleId, targetUrl });

    // 1. Fetch live page HTML
    const fetchService = new FetchService();
    const fetchResult = await fetchService.fetchUrl(targetUrl, {
      timeoutMs: 12000,
      userAgent: "Mozilla/5.0 (compatible; ShopifySeoAuditorLiveRetestBot/1.0)",
    });

    if (!fetchResult.ok || fetchResult.status === 0) {
      await prisma.finding.update({
        where: { id: findingId },
        data: {
          verificationStatus: "COULD_NOT_VERIFY",
          evidence: JSON.stringify({
            lastRetestAt: new Date().toISOString(),
            status: "COULD_NOT_VERIFY",
            error: fetchResult.errorMessage || "Live request timed out",
          }),
        },
      });

      return NextResponse.json({
        success: true,
        fixed: false,
        verified: false,
        verificationStatus: "COULD_NOT_VERIFY",
        message: `Could not verify URL: ${fetchResult.errorMessage || "Request timed out after 12s"}`,
      });
    }

    // 2. Extract HTML signals
    const pageData = HtmlExtractionService.extract(
      targetUrl,
      fetchResult.finalUrl,
      fetchResult.status,
      fetchResult.headers,
      fetchResult.bodyText,
      fetchResult.contentLengthBytes
    );

    // 3. Re-run SEO audit rules on the fresh page
    const freshFindings = SeoOrchestrator.auditPage(pageData);
    const stillFailing = freshFindings.find((f) => f.ruleId === finding.ruleId);

    if (!stillFailing) {
      // 4A. ISSUE RESOLVED! Mark as FIXED
      const updatedEvidence = {
        retestedAt: new Date().toISOString(),
        liveVerification: "PASSED",
        observedTitle: pageData.title,
        observedCanonical: pageData.canonicalUrl,
        statusCode: pageData.statusCode,
      };

      const updated = await prisma.finding.update({
        where: { id: findingId },
        data: {
          status: "fixed",
          verificationStatus: "VERIFIED",
          evidence: JSON.stringify(updatedEvidence),
        },
      });

      // Record remediation event
      await prisma.remediation.create({
        data: {
          auditId,
          findingId,
          status: "fixed",
          notes: "Verified as resolved during live single-finding retest.",
        },
      });

      return NextResponse.json({
        success: true,
        fixed: true,
        verified: true,
        verificationStatus: "VERIFIED",
        message: "Issue verified as RESOLVED on live storefront! Status updated to Fixed.",
        finding: updated,
      });
    } else {
      // 4B. ISSUE STILL PRESENT
      const updatedEvidence = {
        retestedAt: new Date().toISOString(),
        liveVerification: "FAILED",
        stillDetected: true,
        freshEvidence: stillFailing.evidence,
      };

      const updated = await prisma.finding.update({
        where: { id: findingId },
        data: {
          verificationStatus: "VERIFIED",
          evidence: JSON.stringify(updatedEvidence),
        },
      });

      return NextResponse.json({
        success: true,
        fixed: false,
        verified: true,
        verificationStatus: "VERIFIED",
        message: "Issue is still present on the live page.",
        finding: updated,
      });
    }
  } catch (err) {
    logger.error("Live retest failed with exception", undefined, err);
    return NextResponse.json(
      { error: "Internal server error during live retest", details: String(err) },
      { status: 500 }
    );
  }
}
