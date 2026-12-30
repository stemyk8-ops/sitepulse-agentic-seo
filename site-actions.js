// Registers SitePulse AI operations with the official agentify-website browser runtime.
// Only names listed in agent-manifest.json actions.agentTools become website_* tools.
import { App } from "./js/app.js?v=20261230";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getAuditReportAction());
    actions.register(SiteActions.loadSampleSiteAction());
    actions.register(SiteActions.runHtmlAuditAction());
    actions.register(SiteActions.generateFixBundleAction());
    actions.register(SiteActions.exportMarkdownReportAction());
  }

  static getAuditReportAction() {
    return {
      name: "get_audit_report",
      description: "Read the current SEO, AI GEO, structured data, and Agentic Web audit report on this page, including overall score, 4 dimension scores, AI crawler rules, findings, and the current version counter. Call this before answering questions about scores or issues.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false
      },
      execute: SiteActions.getAuditReport
    };
  }

  static getAuditReport() {
    return App.page.getAuditReport();
  }

  static loadSampleSiteAction() {
    return {
      name: "load_sample_site",
      description: "Load one of the three built-in real demo snapshots (xylzy, export_b2b, or missing_seo) and run the deterministic audit, updating the page UI.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sampleId"],
        properties: {
          sampleId: {
            type: "string",
            enum: App.page.sampleIds(),
            description: "Built-in sample ID: xylzy (xylzy.top live snapshot), export_b2b (CNC B2B export site), or missing_seo (missing-SEO SPA)."
          }
        }
      },
      execute: SiteActions.loadSampleSite
    };
  }

  static loadSampleSite(args) {
    return App.page.loadSample(args.sampleId);
  }

  static runHtmlAuditAction() {
    return {
      name: "run_html_audit",
      description: "Audit raw HTML markup plus optional robots.txt, llms.txt, sitemap.xml, and agent-manifest.json content using local deterministic rules, updating the page UI.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["html"],
        properties: {
          url: {
            type: "string",
            maxLength: 300,
            description: "Optional canonical URL of the site being audited."
          },
          html: {
            type: "string",
            minLength: 1,
            maxLength: 200000,
            description: "HTML source code to audit."
          },
          robotsTxt: {
            type: "string",
            maxLength: 20000,
            description: "Optional robots.txt content."
          },
          llmsTxt: {
            type: "string",
            maxLength: 20000,
            description: "Optional llms.txt content."
          },
          sitemapXml: {
            type: "string",
            maxLength: 20000,
            description: "Optional sitemap.xml content or URL list."
          },
          agentManifest: {
            type: "string",
            maxLength: 20000,
            description: "Optional agent-manifest.json content."
          }
        }
      },
      execute: SiteActions.runHtmlAudit
    };
  }

  static runHtmlAudit(args) {
    return App.page.runHtmlAudit(args);
  }

  static generateFixBundleAction() {
    return {
      name: "generate_fix_bundle",
      description: "Generate ready-to-copy <head> meta tags, JSON-LD structured data, AI-friendly robots.txt, and llms.txt for the currently audited site.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false
      },
      execute: SiteActions.generateFixBundle
    };
  }

  static generateFixBundle() {
    return App.page.generateFixBundle();
  }

  static exportMarkdownReportAction() {
    return {
      name: "export_markdown_report",
      description: "Export and download the current diagnostic report and fix code pack as a Markdown (.md) file. Call website_get_audit_report first in this turn to pass its current version. The browser asks the visitor to confirm before downloading.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["expectedVersion"],
        properties: {
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The current version counter returned by website_get_audit_report."
          },
          language: {
            type: "string",
            enum: ["zh", "en"],
            description: "Report language: zh or en."
          }
        }
      },
      execute: SiteActions.exportMarkdownReport
    };
  }

  static exportMarkdownReport(args) {
    return App.page.exportMarkdownReport(args);
  }
}

export const registerActions = SiteActions.registerActions;
