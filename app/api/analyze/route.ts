import { NextRequest, NextResponse } from "next/server";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const REDIRECT_LIMIT = 3;

function isPrivateIPv4(ip: string) {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 0 || b === 168)) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 192 && b === 88);
}

function isPrivateIPv6(ip: string) {
  const value = ip.toLowerCase().split("%")[0];
  return value === "::" || value === "::1" || value.startsWith("fc") ||
    value.startsWith("fd") || /^fe[89ab]/.test(value) ||
    value.startsWith("ff") || value.startsWith("::ffff:") ||
    value.startsWith("2001:db8:");
}

async function validatePublicUrl(input: string) {
  let url: URL;
  try { url = new URL(input); } catch { throw new Error("Enter a valid website URL."); }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP and HTTPS websites are supported.");
  if (url.username || url.password) throw new Error("URLs containing credentials are not allowed.");
  if (url.port && !((url.protocol === "http:" && url.port === "80") || (url.protocol === "https:" && url.port === "443"))) {
    throw new Error("Non-standard ports are not supported.");
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("Private and local network addresses cannot be analyzed.");
  }
  const ipVersion = isIP(host);
  if (ipVersion === 4 && isPrivateIPv4(host)) throw new Error("Private network addresses cannot be analyzed.");
  if (ipVersion === 6 && isPrivateIPv6(host)) throw new Error("Private network addresses cannot be analyzed.");
  if (!ipVersion) {
    let records;
    try { records = await lookup(host, { all: true, verbatim: true }); }
    catch { throw new Error("The website domain could not be resolved."); }
    if (!records.length || records.some((record) => record.family === 4 ? isPrivateIPv4(record.address) : isPrivateIPv6(record.address))) {
      throw new Error("This domain resolves to a private or restricted network address.");
    }
  }
  return url;
}

async function fetchPublicPage(startUrl: string) {
  let current = await validatePublicUrl(startUrl);
  for (let hop = 0; hop <= REDIRECT_LIMIT; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(current, {
        redirect: "manual",
        signal: controller.signal,
        headers: { "user-agent": "EizoraCROStudio/0.1 (+https://eizoralabs.com)", accept: "text/html,application/xhtml+xml" },
      });
    } catch (error) {
      clearTimeout(timer);
      if (controller.signal.aborted) throw new Error("The website took too long to respond.");
      throw new Error("We couldn't reach this website. Check the URL and try again.");
    }

    try {
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location || hop === REDIRECT_LIMIT) throw new Error("The website redirected too many times.");
        current = await validatePublicUrl(new URL(location, current).toString());
        continue;
      }
      if (!response.ok) throw new Error(`The website responded with HTTP ${response.status}.`);
      const type = response.headers.get("content-type") || "";
      if (!/text\/html|application\/xhtml\+xml/i.test(type)) throw new Error("This URL did not return an HTML page.");
      const declaredLength = Number(response.headers.get("content-length") || 0);
      if (declaredLength > MAX_BYTES) throw new Error("The page is larger than the 2 MB analysis limit.");
      if (!response.body) throw new Error("The website returned an empty response.");
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BYTES) { await reader.cancel(); throw new Error("The page is larger than the 2 MB analysis limit."); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      return { html: new TextDecoder().decode(bytes), finalUrl: current.toString(), status: response.status };
    } catch (error) {
      if (controller.signal.aborted) throw new Error("The website took too long to respond while its page was downloading.");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("The website could not be reached safely.");
}

function decodeText(value: string) {
  const named: Record<string, string> = {
    nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", ndash: "–",
    mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", trade: "™",
    copy: "©", reg: "®", hellip: "…",
  };
  return value
    .replace(/&([a-z]+);/gi, (match, name: string) => named[name.toLowerCase()] ?? match)
    .replace(/&#(\d+);/g, (match, digits: string) => {
      const point = Number(digits);
      return Number.isInteger(point) && point >= 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point) : match;
    })
    .replace(/&#x([\da-f]+);/gi, (match, digits: string) => {
      const point = Number.parseInt(digits, 16);
      return Number.isInteger(point) && point >= 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point) : match;
    })
    .replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}
function tags(html: string, name: string) { return [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>([\\s\\S]*?)<\\/${name}\\s*>`, "gi"))]; }
function attr(source: string, name: string) {
  const match = source.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
}
function finding(
  id: string, title: string, category: string,
  severity: "High" | "Medium" | "Low" | "Info",
  evidence: string, recommendation: string,
  confidence: "High" | "Medium", status: "Observed" | "Potential issue" = "Observed"
) {
  return { id, title, category, severity, status, confidence, evidence, recommendation };
}

function analyze(html: string, finalUrl: string) {
  const findings = [];
  const title = decodeText(tags(html, "title")[0]?.[2] || "");
  const description = decodeText(attr((html.match(/<meta\b[^>]*name\s*=\s*["']description["'][^>]*>/i) || [""])[0], "content"));
  const h1s = tags(html, "h1").map((m) => decodeText(m[2])).filter(Boolean);
  const headings = ["h1", "h2", "h3"].flatMap((name) => tags(html, name).map((m) => ({ level: name, text: decodeText(m[2]) }))).filter((h) => h.text);
  const images = [...html.matchAll(/<img\b([^>]*)>/gi)].map((m) => ({
    hasAlt: /(?:^|\s)alt\s*=/i.test(m[1]),
    alt: attr(m[1], "alt"),
    src: attr(m[1], "src"),
  }));
  const links = tags(html, "a").map((m) => ({ text: decodeText(m[2]), href: attr(m[1], "href") }));
  const buttons = tags(html, "button").map((m) => decodeText(m[2]));
  const forms = tags(html, "form");
  const ctaPattern = /buy now|add to cart|shop now|get started|sign up|subscribe|book now|contact us|request a quote|learn more|start free|try free|checkout/i;
  const ctas = [...links.map((x) => x.text), ...buttons].filter((x) => ctaPattern.test(x));
  const viewport = /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html);
  const canonical = attr((html.match(/<link\b[^>]*rel\s*=\s*["']canonical["'][^>]*>/i) || [""])[0], "href");

  if (!title) findings.push(finding("title-missing", "Page title not detected", "SEO & clarity", "Medium", "No non-empty <title> element was found in the returned HTML.", "Add a concise, page-specific title that communicates the page topic and brand.", "High"));
  else if (title.length > 70) findings.push(finding("title-length-review", "Page title may need a search preview review", "SEO & clarity", "Info", `The extracted title contains ${title.length} characters. Search engines may display titles differently depending on device, query, and available width; character count alone does not establish a defect.`, "Preview how the title communicates the page topic and brand in search results. Shorten it only if important wording is likely to be obscured or the title feels repetitive.", "Medium", "Potential issue"));
  if (!description) findings.push(finding("description-missing", "Meta description not detected", "SEO & clarity", "Low", "No meta description was found in the returned HTML.", "Add a concise description that accurately summarizes the page and its value.", "High"));
  if (h1s.length === 0) findings.push(finding("h1-missing", "No H1 heading detected", "Content hierarchy", "Medium", "No H1 element was found in the returned HTML.", "Add a clear primary heading that communicates the page's main purpose.", "High"));
  if (h1s.length > 1) findings.push(finding("multiple-h1", "Multiple H1 headings detected", "Content hierarchy", "Low", `Found ${h1s.length} H1 headings in the returned HTML.`, "Review the heading hierarchy and ensure the page has one clearly dominant main heading where appropriate.", "High"));
  const missingAltAttribute = images.filter((img) => !img.hasAlt).length;
  const emptyAlt = images.filter((img) => img.hasAlt && !img.alt).length;
  if (missingAltAttribute) findings.push(finding("image-alt-missing", "Some images have no alt attribute", "Accessibility", missingAltAttribute > 5 ? "Medium" : "Low", `${missingAltAttribute} of ${images.length} extracted image elements do not include an alt attribute. ${emptyAlt} additional images explicitly use empty alt text, which can be appropriate for decorative images.`, "Review images without an alt attribute. Add concise, meaningful descriptions to informative images; use alt=\"\" for images that are purely decorative or redundant.", "High"));
  if (emptyAlt) findings.push(finding("image-alt-empty-review", "Empty alt text should be reviewed in context", "Accessibility", "Info", `${emptyAlt} image elements have an explicitly empty alt attribute. Empty alt text is valid for decorative images, so this count is informational rather than a confirmed accessibility issue.`, "Check whether each empty-alt image is decorative. If it conveys product, feature, or other meaningful information, provide an appropriate text alternative.", "Medium", "Potential issue"));
  if (!viewport) findings.push(finding("viewport-missing", "Mobile viewport declaration not detected", "Mobile readiness", "Medium", "No viewport meta tag was found in the returned HTML.", "Add a responsive viewport meta tag and verify the layout on real mobile screen sizes.", "High"));
  if (ctas.length === 0) findings.push(finding("cta-not-detected", "No common call-to-action label detected", "Conversion clarity", "Medium", "The returned HTML contained no button or link text matching the analyzer's common CTA phrase list.", "Review the primary action and make its label specific, visible, and aligned with the page goal. This check may miss icon-only or custom-script controls.", "Medium"));
  if (forms.length === 0) findings.push(finding("no-form", "No HTML form detected", "Conversion path", "Info", "No <form> element was found in the returned HTML.", "If the page is intended to collect leads or registrations, verify that its conversion path is clear. Forms may be rendered dynamically or handled by third-party scripts.", "Medium"));
  if (canonical === "") findings.push(finding("canonical-missing", "Canonical link not detected", "SEO & technical", "Info", "No canonical link element was found in the returned HTML.", "If this page can be reached through multiple URLs, consider specifying its preferred canonical URL.", "High"));

  return {
    url: finalUrl, analyzedAt: new Date().toISOString(),
    page: { title: title || null, description: description || null, h1Count: h1s.length, headings: headings.slice(0, 30), imageCount: images.length, imagesMissingAlt: missingAltAttribute, imagesEmptyAlt: emptyAlt, linkCount: links.length, formCount: forms.length, ctaCount: ctas.length, hasViewport: viewport, canonical: canonical || null },
    findings,
    note: "This is a static HTML inspection. It may not detect content rendered by JavaScript, visual layout, analytics, actual conversion rates, or real user behavior."
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = typeof body?.url === "string" ? body.url.trim() : "";
    if (!input || input.length > 2048) return NextResponse.json({ error: "Enter a website URL under 2,048 characters." }, { status: 400 });
    const initial = input.includes("://") ? input : `https://${input}`;
    await validatePublicUrl(initial);
    const page = await fetchPublicPage(initial);
    return NextResponse.json(analyze(page.html, page.finalUrl));
  } catch (error) {
    const message = error instanceof Error ? error.message : "The analysis could not be completed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
