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
  const descriptionTag = (html.match(/<meta\b(?=[^>]*\bname\s*=\s*["']description["'])[^>]*>/i) || [""])[0];
  const description = decodeText(attr(descriptionTag, "content"));
  const headingMatches = [...html.matchAll(/<(h[1-6])\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)];
  const headings = headingMatches.map((m) => ({
    level: m[1].toLowerCase(),
    text: decodeText(m[3].replace(/<[^>]*>/g, " ")),
  })).filter((h) => h.text);
  const h1s = headings.filter((h) => h.level === "h1");
  const headingSkips = headings.slice(1).flatMap((heading, index) => {
    const previous = headings[index];
    const from = Number(previous.level.slice(1));
    const to = Number(heading.level.slice(1));
    return to > from + 1 ? [{ from: previous.level, to: heading.level, text: heading.text }] : [];
  });
  const imageElements = [...html.matchAll(/<img\b([^>]*)>/gi)].map((m, index) => {
    const attributes = m[1];
    const hasAlt = /(?:^|\s)alt\s*=/i.test(attributes);
    const alt = attr(attributes, "alt");
    const srcset = attr(attributes, "srcset") || attr(attributes, "data-srcset") || attr(attributes, "data-lazy-srcset") || attr(attributes, "data-flickity-lazyload");
    const srcCandidateRaw = attr(attributes, "src") || attr(attributes, "data-src") || attr(attributes, "data-lazy-src") || attr(attributes, "data-original") || attr(attributes, "data-image") || attr(attributes, "data-zoom-image") || attr(attributes, "data-flickity-lazyload") || attr(attributes, "data-bg") || attr(attributes, "data-background") || (srcset ? srcset.split(",")[0].trim().split(/\s+/)[0] : "");
    const srcCandidate = decodeText(srcCandidateRaw).replace(/^['"]|['"]$/g, "").trim();
    const className = attr(attributes, "class").toLowerCase();
    const role = attr(attributes, "role").toLowerCase();
    const ariaHidden = attr(attributes, "aria-hidden").toLowerCase() === "true";
    const before = html.slice(0, m.index || 0);
    const ancestorTags = [...before.matchAll(/<([a-z][\w:-]*)\b([^>]*)>|<\/([a-z][\w:-]*)\s*>/gi)].slice(-30);
    const stack: { tag: string; attrs: string }[] = [];
    const voidTags = new Set(["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"]);
    for (const token of ancestorTags) {
      const tag = (token[1] || token[3] || "").toLowerCase();
      if (!tag) continue;
      if (token[3]) {
        const at = stack.map((entry) => entry.tag).lastIndexOf(tag);
        if (at >= 0) stack.splice(at);
      } else if (!voidTags.has(tag) && !token[2]?.trimEnd().endsWith("/")) {
        stack.push({ tag, attrs: token[2] || "" });
      }
    }
    const ancestors = stack.slice(-4).map((entry) => entry.tag + " " + attr(entry.attrs, "class") + " " + attr(entry.attrs, "id") + " " + attr(entry.attrs, "data-testid")).join(" ").toLowerCase();
    const ownContext = className + " " + attr(attributes, "id").toLowerCase() + " " + srcCandidate.toLowerCase();
    const blockedContext = /\b(collection|collection-grid|collection-list|blog|article|post|journal|navigation|navbar|header|footer|menu|breadcrumb|recommendation|related-products)\b/.test(ancestors);
    const productDetailContext = !blockedContext && /product__media|product-media|product-gallery|product-single|product_detail|product-detail|data-product-media|data-product-image|product-main-image|product__photo|product__image-wrapper|product-gallery__image|product-single__media|product__media-item|product__media-list|product-media-container/.test(ownContext + " " + ancestors);
    const contentContext = /\b(collection|collection-grid|collection-list|blog|article|post|journal|navigation|navbar|header|footer|menu|breadcrumb)\b/.test(ancestors + " " + ownContext) || /\b(nav|navigation|nav-thumb|thumbnail|thumb|menu-item|header-logo|footer-logo)\b/.test(ownContext);
    const decorativeSignal = role === "presentation" || role === "none" || ariaHidden ||
      /(^|[\s_-])(decorative|separator|divider|spacer)([\s_-]|$)/.test(className);
    const classification = !hasAlt ? "missing-alt" : alt ? "has-alt" : productDetailContext ? "product-context" : contentContext ? "content-context" : decorativeSignal ? "likely-decorative" : "manual-review";
    const reason = !hasAlt ? "No alt attribute was found." : alt ? "A non-empty alt attribute is present." : productDetailContext ? "Found explicit product-detail media/gallery markup in the image or its nearby container." : contentContext ? "Image is inside blog, collection, navigation, or other editorial/site-chrome markup; not treated as a product-detail image." : decorativeSignal ? "Explicit presentation, hidden, or decorative markup signal was found." : "No reliable product-detail or decorative signal was found; visual review is needed.";
    let absoluteSrc = "";
    try { const parsed = srcCandidate ? new URL(srcCandidate, finalUrl) : null; absoluteSrc = parsed && ["http:", "https:"].includes(parsed.protocol) ? parsed.toString() : ""; } catch { absoluteSrc = ""; }
    return { index: index + 1, hasAlt, alt, src: absoluteSrc, className: attr(attributes, "class"), role, ariaHidden, productContext: productDetailContext, classification, reason };
  });
  const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)].map((m) => ({
    text: decodeText(m[2].replace(/<[^>]*>/g, " ")),
    label: attr(m[1], "aria-label") || attr(m[1], "title"),
    href: attr(m[1], "href"), element: "link",
  }));
  const buttons = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button\s*>/gi)].map((m) => ({
    text: decodeText(m[2].replace(/<[^>]*>/g, " ")),
    label: attr(m[1], "aria-label") || attr(m[1], "title"), href: attr(m[1], "formaction"), formMethod: attr(m[1], "formmethod"), element: "button",
  }));
  const inputActions = [...html.matchAll(/<input\b([^>]*\btype\s*=\s*["']?(?:submit|button)["']?[^>]*)>/gi)].map((m) => ({
    text: attr(m[1], "value"),
    label: attr(m[1], "aria-label") || attr(m[1], "title"), href: attr(m[1], "formaction"), formMethod: attr(m[1], "formmethod"), element: "input",
  }));
  const forms = tags(html, "form");\n  const formEvidence = forms.map((m) => ({ action: attr(m[1], "action"), method: (attr(m[1], "method") || "get").toLowerCase(), id: attr(m[1], "id") }));
  const actionElements = [...links, ...buttons, ...inputActions].map((element) => {
    const label = (element.text + " " + element.label).trim();
    const primary = /\b(buy now|add to cart|add to bag|checkout|place order|shop now|book now|start free trial|start free|sign up|create account|subscribe|request a quote|get a quote|schedule (?:a )?demo|book (?:a )?consultation)\b/i.test(label);
    const secondary = /\b(get started|contact us|learn more|discover more|view (?:details|products)|explore|see plans|download|register|apply now)\b/i.test(label);
    let destination = "";
    try { const parsed = element.href ? new URL(element.href, finalUrl) : null; destination = parsed && ["http:", "https:"].includes(parsed.protocol) ? parsed.toString() : ""; } catch { destination = ""; }
        let formAction = "";
    let formMethod = element.formMethod || "";
    if (!element.href && (element.element === "button" || element.element === "input")) {
      const tagPattern = element.element === "button" ? /<button\b[^>]*>[\s\S]*?<\/button\s*>/gi : /<input\b[^>]*>/gi;
      const matchIndex = actionElements.length;
      void tagPattern; void matchIndex;
    }
    return { label: label || "(No accessible text label detected)", kind: primary ? "primary" : secondary ? "secondary" : "other", element: element.element, destination, formMethod };
  });
  const primaryCtas = actionElements.filter((item) => item.kind === "primary");
  const secondaryCtas = actionElements.filter((item) => item.kind === "secondary");
  const ctas = actionElements.filter((item) => item.kind !== "other");
  const viewport = /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(html);
  const canonical = attr((html.match(/<link\b[^>]*rel\s*=\s*["']canonical["'][^>]*>/i) || [""])[0], "href");

  const missingAltAttribute = imageElements.filter((img) => !img.hasAlt).length;
  const emptyAltImages = imageElements.filter((img) => img.hasAlt && !img.alt);
  const emptyAltProductContext = emptyAltImages.filter((img) => img.classification === "product-context").length;
  const emptyAltLikelyDecorative = emptyAltImages.filter((img) => img.classification === "likely-decorative").length;
  const emptyAltContentContext = emptyAltImages.filter((img) => img.classification === "content-context").length;
  const emptyAltManualReview = emptyAltImages.length - emptyAltProductContext - emptyAltLikelyDecorative - emptyAltContentContext;
  const missingAltProductContext = imageElements.filter((img) => !img.hasAlt && img.productContext).length;

  if (!title) findings.push(finding("title-missing", "Page title not detected", "SEO & clarity", "Medium", "No non-empty <title> element was found in the returned HTML.", "Add a concise, page-specific title that communicates the page topic and brand.", "High"));
  else if (title.length > 70) findings.push(finding("title-length-review", "Page title may need a search preview review", "SEO & clarity", "Info", "The extracted title contains " + title.length + " characters. Search engines may display titles differently depending on device, query, and available width; character count alone does not establish a defect.", "Preview how the title communicates the page topic and brand in search results. Shorten it only if important wording is likely to be obscured or the title feels repetitive.", "Medium", "Potential issue"));
  if (!description) findings.push(finding("description-missing", "Meta description not detected", "SEO & clarity", "Low", "No meta description was found in the returned HTML.", "Add a concise description that accurately summarizes the page and its value.", "High"));
  else if (description.length > 180) findings.push(finding("description-length-review", "Meta description may need a preview review", "SEO & clarity", "Info", "The extracted meta description contains " + description.length + " characters. Search snippets can vary and may be rewritten, so this length is a review signal rather than a fixed ranking rule.", "Preview the description on mobile and desktop. Keep the most useful page-specific information near the beginning.", "Medium", "Potential issue"));
  if (h1s.length === 0) findings.push(finding("h1-missing", "No H1 heading detected", "Content hierarchy", "Medium", "No H1 element was found in the returned HTML.", "Add a clear primary heading that communicates the page's main purpose.", "High"));
  if (h1s.length > 1) findings.push(finding("multiple-h1", "Multiple H1 headings detected", "Content hierarchy", "Info", "Found " + h1s.length + " H1 headings in the returned HTML. Multiple H1 elements are allowed in HTML; review whether the page still has a clear primary topic and logical hierarchy.", "Check that headings communicate the page structure clearly to visitors and assistive technology. Do not remove an H1 solely to satisfy a count.", "Medium", "Potential issue"));
  if (headingSkips.length) findings.push(finding("heading-level-skips", "Heading levels may skip in the page outline", "Content hierarchy", "Low", headingSkips.length + " heading transition(s) move down by more than one level in the extracted sequence. Example: " + headingSkips[0].from + " to " + headingSkips[0].to + ".", "Review the document outline so nested sections use a logical heading order. A visual style change alone does not require changing heading semantics.", "Medium", "Potential issue"));
  if (missingAltAttribute) findings.push(finding("image-alt-missing", "Some images have no alt attribute", "Accessibility", missingAltAttribute > 5 ? "Medium" : "Low", missingAltAttribute + " of " + imageElements.length + " extracted image elements do not include an alt attribute. " + missingAltProductContext + " of these occur in markup that looks product-related and deserve closer review.", "Review each image without alt text. Add concise descriptions to informative product and content images; use alt=\"\" for purely decorative images.", "High"));
  if (emptyAltProductContext) findings.push(finding("image-alt-product-review", "Product-context images use empty alt text", "Accessibility", "Medium", emptyAltProductContext + " image(s) with empty alt text appear inside product-related markup or use product-related image names. This is a contextual signal, not proof that each image conveys unique information.", "Inspect these images in the page. If they show a product, color, angle, or detail that matters to shoppers, provide a useful text alternative. Keep empty alt for redundant or decorative images.", "Medium", "Potential issue"));
  if (emptyAltManualReview) findings.push(finding("image-alt-manual-review", "Some empty-alt images need contextual review", "Accessibility", "Info", emptyAltManualReview + " image(s) have empty alt text but could not be confidently classified as decorative or product-related from their static HTML context.", "Review these images visually. Keep alt=\"\" when an image is decorative or redundant; describe it when it communicates information not available in nearby text.", "Medium", "Potential issue"));
  if (emptyAltLikelyDecorative) findings.push(finding("image-alt-decorative", "Images appear intentionally decorative", "Accessibility", "Info", emptyAltLikelyDecorative + " image(s) with empty alt text also have decorative signals such as presentation roles, aria-hidden, or decorative/icon class names. These are not counted as confirmed defects.", "No change is suggested unless visual review shows that an image communicates meaningful content.", "Medium"));
  if (!viewport) findings.push(finding("viewport-missing", "Mobile viewport declaration not detected", "Mobile readiness", "Medium", "No viewport meta tag was found in the returned HTML.", "Add a responsive viewport meta tag and verify the layout on real mobile screen sizes.", "High"));
  if (primaryCtas.length === 0 && secondaryCtas.length === 0) findings.push(finding("cta-not-detected", "No recognizable call-to-action label detected", "Conversion clarity", "Medium", "No submitted button or link label matched the analyzer's current primary or secondary CTA phrase groups. Icon-only, custom-script, and image-based controls may not be detected.", "Review the page's main conversion action and make its label specific, visible, and aligned with the visitor's goal.", "Medium", "Potential issue"));
  else if (primaryCtas.length === 0) findings.push(finding("primary-cta-review", "No strong primary action label detected", "Conversion clarity", "Info", "Detected " + secondaryCtas.length + " secondary or exploratory action label(s), but no clear purchase, booking, signup, or lead-generation action from the current phrase list.", "Check whether the page has a clear next step. A primary action may use custom wording or be rendered by JavaScript and therefore not appear in this static check.", "Medium", "Potential issue"));
  if (forms.length === 0) findings.push(finding("no-form", "No HTML form detected", "Conversion path", "Info", "No <form> element was found in the returned HTML.", "If the page is intended to collect leads or registrations, verify that its conversion path is clear. Forms may be rendered dynamically or handled by third-party scripts.", "Medium"));
  if (!canonical) findings.push(finding("canonical-missing", "Canonical link not detected", "SEO & technical", "Info", "No canonical link element was found in the returned HTML.", "If this page can be reached through multiple URLs, consider specifying its preferred canonical URL.", "High"));

  return {
    url: finalUrl, analyzedAt: new Date().toISOString(),
    page: {
      title: title || null, description: description || null,
      h1Count: h1s.length, headings: headings.slice(0, 40),
      imageCount: imageElements.length, imagesMissingAlt: missingAltAttribute,
      imagesEmptyAlt: emptyAltImages.length, imagesEmptyAltProductContext: emptyAltProductContext, imagesEmptyAltContentContext: emptyAltContentContext,
      imagesEmptyAltLikelyDecorative: emptyAltLikelyDecorative, imagesEmptyAltManualReview: emptyAltManualReview,
      imagesMissingAltProductContext: missingAltProductContext,
      linkCount: links.length, formCount: forms.length,
      ctaCount: ctas.length, primaryCtaCount: primaryCtas.length, secondaryCtaCount: secondaryCtas.length,
      hasViewport: viewport, canonical: canonical || null,
      imageEvidence: imageElements.filter((img) => img.classification !== "has-alt").slice(0, 200).map((img) => ({
        index: img.index, src: img.src, alt: img.hasAlt ? img.alt : null,
        hasAlt: img.hasAlt, classification: img.classification, reason: img.reason, className: img.className,
      })),
      ctaEvidence: actionElements.filter((item) => item.kind !== "other").slice(0, 100), formEvidence: formEvidence.map((form) => ({ action: (() => { try { const u = form.action ? new URL(form.action, finalUrl) : new URL(finalUrl); return ["http:", "https:"].includes(u.protocol) ? u.toString() : ""; } catch { return ""; } })(), method: form.method, id: form.id })).slice(0, 50),
    },
    findings,
    note: "This is a static HTML inspection. Image and CTA classifications are heuristic context signals, not visual verification. It may not detect JavaScript-rendered content, visual layout, analytics, actual conversion rates, or real user behavior."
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
