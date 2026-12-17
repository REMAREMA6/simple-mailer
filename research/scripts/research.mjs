import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const config = JSON.parse(readFileSync(new URL("../queries.json", import.meta.url), "utf8"));
const day = new Date().toISOString().slice(0, 10);
const outDir = new URL(`../results/${day}/`, import.meta.url);
mkdirSync(outDir, { recursive: true });

const KEYWORDS = /(limit|per day|per month|per hour|daily|monthly|free|quota|sandbox|verif|warm|reputation|spam|complaint|unsubscribe|dkim|spf|dmarc|consent|credit card|upgrade|increase|request|prohibited|not allowed|must|required|penalt)/i;
const BLOCKED = /(captcha|unusual traffic|verify you are human|access denied|are you a robot|anomaly)/i;

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

function pickLines(text) {
  const seen = new Set();
  const out = [];
  for (const raw of text.split(/\n+/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (line.length < 20 || line.length > 400) continue;
    if (!KEYWORDS.test(line) || seen.has(line)) continue;
    seen.add(line);
    out.push(line);
    if (out.length >= 80) break;
  }
  return out;
}

const summary = [];
const browser = await chromium.launch();
const context = await browser.newContext({
  locale: "en-US",
  viewport: { width: 1366, height: 900 }
});

for (const target of config.pages) {
  const page = await context.newPage();
  const entry = { type: "page", name: target.name, url: target.url, status: "ok", lines: 0 };
  try {
    const response = await page.goto(target.url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(2500);
    const httpStatus = response ? response.status() : 0;
    const title = await page.title();
    const text = await page.evaluate(() => document.body ? document.body.innerText : "");
    if (httpStatus >= 400 || BLOCKED.test(text.slice(0, 1500))) {
      entry.status = `blocked-or-error (HTTP ${httpStatus}); not bypassing`;
    }
    const lines = entry.status === "ok" ? pickLines(text) : [];
    entry.lines = lines.length;
    entry.title = title;
    writeFileSync(
      new URL(`page-${slug(target.name)}.md`, outDir),
      `# ${target.name}\n\nSource: ${target.url}\nFetched: ${new Date().toISOString()}\nHTTP: ${httpStatus}\nTitle: ${title}\nStatus: ${entry.status}\n\nLines mentioning limits, rules or requirements (extracted, not the whole page):\n\n${lines.map((l) => "- " + l).join("\n")}\n`
    );
  } catch (error) {
    entry.status = "error: " + String(error.message || error).slice(0, 160);
  }
  summary.push(entry);
  console.log(entry.type, entry.name, entry.status, entry.lines);
  await page.close();
}

for (const query of config.searches) {
  const page = await context.newPage();
  const entry = { type: "search", name: query, status: "ok", lines: 0 };
  try {
    await page.goto("https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query), { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(1500);
    const text = await page.evaluate(() => document.body ? document.body.innerText : "");
    if (BLOCKED.test(text.slice(0, 1500))) {
      entry.status = "blocked; not bypassing";
      writeFileSync(new URL(`search-${slug(query)}.md`, outDir), `# ${query}\n\nStatus: ${entry.status}\n`);
    } else {
      const results = await page.$$eval(".result", (nodes) =>
        nodes.slice(0, 10).map((n) => ({
          title: (n.querySelector(".result__a") || {}).innerText || "",
          href: (n.querySelector(".result__a") || {}).href || "",
          snippet: (n.querySelector(".result__snippet") || {}).innerText || ""
        }))
      );
      entry.lines = results.length;
      writeFileSync(
        new URL(`search-${slug(query)}.md`, outDir),
        `# Search: ${query}\n\nFetched: ${new Date().toISOString()}\n\n${results.map((r) => `- ${r.title}\n  ${r.href}\n  ${r.snippet.replace(/\s+/g, " ").trim()}`).join("\n")}\n`
      );
    }
  } catch (error) {
    entry.status = "error: " + String(error.message || error).slice(0, 160);
  }
  summary.push(entry);
  console.log(entry.type, entry.name, entry.status, entry.lines);
  await page.close();
}

await browser.close();
writeFileSync(new URL("_summary.json", outDir), JSON.stringify(summary, null, 2));
