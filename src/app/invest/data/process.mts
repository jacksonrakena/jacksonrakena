/**
 * Turns the raw platform scrapes in ./inputs into a publishable snapshot in ./outputs.
 *
 *   yarn invest:process
 *
 * Inputs (gitignored, never published):
 *   inputs/cfs.html                                     CFS FirstChoice super -> Investments page
 *   inputs/aware.html                                   Aware Super member home page (optional)
 *   inputs/sharesight.htm                               Sharesight portfolio overview (AU$ view)
 *   inputs/shareworks_files/userEsoapAccountSummary.html Shareworks "Stock Options and Awards" iframe
 *   inputs/cash_accounts.json                           [{ "name": "...", "amount_aud": 123 }] (optional)
 *
 * Public data (committed):
 *   funds.json                  official name and country weights of each brokerage ETF, from the issuer
 *
 * Outputs (committed, published):
 *   outputs/<YYYY-MM-DD>.json   one snapshot per update, percentages only
 *   outputs/index.ts            generated list of all snapshots, newest first
 *
 * Dollar amounts are read only to compute weights and are never written. After building
 * the snapshot the script audits the JSON and refuses to write it if anything that looks
 * like money, a unit count or an identifier slipped through.
 */
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, type HTMLElement } from "node-html-parser";
import type { Category, CategorySummary, Holding, Region, RegionSlice, Snapshot, SourceInfo } from "./types";

const here = dirname(fileURLToPath(import.meta.url));
const INPUTS = join(here, "inputs");
const OUTPUTS = join(here, "outputs");

const FILES = {
  cfs: join(INPUTS, "cfs.html"),
  sharesight: join(INPUTS, "sharesight.htm"),
  shareworks: join(INPUTS, "shareworks_files", "userEsoapAccountSummary.html"),
  cash: join(INPUTS, "cash_accounts.json"),
  aware: join(INPUTS, "aware.html"),
  funds: join(here, "funds.json"),
};

// Key order is display order (and the validated colour order on the page).
const CATEGORY_META: Record<Category, { label: string; access: string; restricted: boolean; unvested: boolean }> = {
  brokerage: { label: "Brokerage", access: "Liquid", restricted: false, unvested: false },
  super: { label: "Superannuation", access: "Preserved until retirement", restricted: true, unvested: false },
  rsu: { label: "Unvested RSUs", access: "Vests over time, subject to employment", restricted: true, unvested: true },
  cash: { label: "Cash", access: "Liquid", restricted: false, unvested: false },
};

const REGION_LABELS: Record<Region, string> = {
  us: "United States",
  au: "Australia",
  jp: "Japan",
  row: "Rest of world",
};

// ---------------------------------------------------------------------------
// helpers

/** Raw dollar/unit strings seen while parsing, used by the leak audit. */
const sensitive = new Set<string>();

function fail(msg: string): never {
  console.error(`\n✗ ${msg}`);
  process.exit(1);
}

function text(el: HTMLElement | null | undefined): string {
  return (el?.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** "$1,234.56", "-$78.90", "$4,321.00 AUD", "1,234.5678" -> number. Records the raw string. */
function num(raw: string, what: string): number {
  const cleaned = raw.replace(/AUD|AU\$|US\$|\$|,|\s/g, "");
  const n = Number(cleaned);
  if (!cleaned || Number.isNaN(n)) fail(`Could not read a number for ${what}: "${raw}"`);
  if (Math.abs(n) >= 1) {
    sensitive.add(cleaned.replace(/^-/, ""));
    sensitive.add(Math.abs(n).toFixed(2));
  }
  return n;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** "17 Dec 2026" -> "2026-12-17" */
function isoDate(dmy: string, what: string): string {
  const m = dmy.match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})$/);
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  if (!m || month < 0) fail(`Could not read the date for ${what}: "${dmy}"`);
  return `${m[3]}-${String(month + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

function localIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function assertClose(a: number, b: number, what: string, tolerance = 0.05) {
  if (Math.abs(a - b) > tolerance) fail(`${what}: rows add up to ${a.toFixed(2)} but the page total is ${b.toFixed(2)}. Has the page layout changed?`);
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function load(path: string, label: string): HTMLElement {
  let html: string;
  try {
    html = readFileSync(path, "utf8");
  } catch {
    fail(`Missing ${label} scrape at ${path}`);
  }
  return parse(html, { blockTextElements: { script: false, style: false, noscript: false } });
}

// ---------------------------------------------------------------------------
// sources. Each returns AUD values, which stay inside this process.

interface RawHolding {
  name: string;
  ticker: string | null;
  platform: string;
  category: Category;
  valueAud: number;
}

function readCfs(): { holdings: RawHolding[]; source: SourceInfo } {
  const root = load(FILES.cfs, "CFS");
  const grid = root.querySelector(".investment-allocation-grid");
  if (!grid) fail("CFS: couldn't find the investment allocation table. Save the Investments page.");

  const headers = grid.querySelectorAll(".grid-header-row > .col").map(text);
  const col = (name: string) => {
    const i = headers.indexOf(name);
    if (i < 0) fail(`CFS: no "${name}" column (found: ${headers.join(", ")})`);
    return i;
  };
  const [iName, iValue] = [col("Investment option"), col("Value ($)")];

  const holdings: RawHolding[] = grid.querySelectorAll(".grid-row").map((row) => {
    const cells = row.querySelectorAll(":scope > .col").map(text);
    return {
      name: cells[iName],
      ticker: null,
      platform: "Colonial First State",
      category: "super",
      valueAud: num(cells[iValue], `CFS ${cells[iName]} value`),
    };
  });
  if (holdings.length === 0) fail("CFS: no investment options found");

  const footer = grid.querySelectorAll(".grid-footer-row > .col").map(text);
  assertClose(holdings.reduce((s, h) => s + h.valueAud, 0), num(footer[iValue], "CFS total"), "CFS");

  const asAt = text(root).match(/as at\s*(\d{1,2} [A-Za-z]{3,9} \d{4})/)?.[1];
  if (!asAt) fail("CFS: couldn't find the 'as at' date under the table");
  return { holdings, source: { platform: "Colonial First State", asAt: isoDate(asAt, "CFS") } };
}

function readSharesight(): { holdings: RawHolding[]; source: SourceInfo } {
  const root = load(FILES.sharesight, "Sharesight");
  const body = text(root);

  const asAt = body.match(/Portfolio value\s*AU\$[\d,.]+\s*On\s*(\d{1,2} [A-Za-z]{3} \d{4})/)?.[1];
  if (!asAt) fail("Sharesight: couldn't find 'Portfolio value AU$… On <date>'. Is the portfolio shown in AUD?");

  // The holdings table is the one whose body rows carry data-index (virtualised rows).
  const table = root.querySelectorAll("table").find((t) => t.querySelector("tbody tr[data-index]"));
  if (!table) fail("Sharesight: couldn't find the holdings table");
  const headers = table.querySelectorAll("thead th").map(text);
  const col = (name: string) => {
    const i = headers.indexOf(name);
    if (i < 0) fail(`Sharesight: no "${name}" column (found: ${headers.join(", ")}). Reset the table columns to default.`);
    return i;
  };
  const [iQty, iValue] = ["Quantity", "Value"].map(col);

  const all = table.querySelectorAll("tbody tr[data-index]").map((row) => {
    const cells = row.querySelectorAll(":scope > td");
    const code = text(cells[0].querySelector("h6")); // "GGBL | ASX"
    const name = text(cells[0].querySelector("p"));
    if (!code || !name) fail(`Sharesight: couldn't read the instrument in a row ("${text(cells[0])}")`);
    const t = cells.map(text);
    if (!t[iValue].includes("$")) fail(`Sharesight: expected a dollar value, got "${t[iValue]}". Switch the table to AU$, not %.`);
    num(t[iQty], `${code} quantity`); // recorded for the leak audit
    return {
      name,
      ticker: code.replace(/\s*\|\s*/, ":"), // "GGBL:ASX"
      platform: "Sharesight",
      category: "brokerage" as const,
      valueAud: num(t[iValue], `${code} value`),
    };
  });

  const grand = root.querySelectorAll("table").find((t) => text(t.querySelector("thead th")).startsWith("Grand Total"));
  const grandRow = grand?.querySelectorAll("tr").find((r) => text(r).startsWith("Grand total"));
  if (!grandRow) fail("Sharesight: couldn't find the grand total row");
  const grandValue = num(text(grandRow.querySelectorAll(":scope > td")[iValue]), "Sharesight grand total");
  assertClose(all.reduce((s, h) => s + h.valueAud, 0), grandValue, "Sharesight");

  // Closed positions (value 0) still show in the table; they aren't part of today's allocation.
  const holdings = all.filter((h) => h.valueAud > 0);
  if (holdings.length === 0) fail("Sharesight: no open positions found");
  return { holdings, source: { platform: "Sharesight", asAt: isoDate(asAt, "Sharesight") } };
}

function readAware(): { holdings: RawHolding[]; source: SourceInfo } | null {
  if (!existsSync(FILES.aware)) return null;
  const root = load(FILES.aware, "Aware");
  const body = text(root);

  const balance = body.match(/Your balance of (\$[\d,]+\.\d{2}) is invested in/)?.[1];
  if (!balance) fail("Aware: couldn't find 'Your balance of $… is invested in'. Save the member home page.");

  // The allocation chart's accessible label names each option and its balance:
  // "The 0 series is a Bar chart representing International Shares.The data is as follows: the data for Investment balance is 1234.56, …"
  const chart = root
    .querySelectorAll("[aria-label]")
    .map((el) => el.getAttribute("aria-label") ?? "")
    .find((label) => label.includes("series is a Bar chart representing"));
  if (!chart) fail("Aware: couldn't find the investment allocation chart");
  const options = [...chart.matchAll(/series is a Bar chart representing ([^.]+)\.\s*The data is as follows: the data for Investment balance is ([\d.]+)/g)];
  if (options.length === 0) fail("Aware: couldn't read any investment options from the allocation chart");

  const holdings: RawHolding[] = options.map(([, name, value]) => ({
    name: name.trim(),
    ticker: null,
    platform: "Aware Super",
    category: "super",
    valueAud: num(value, `Aware ${name} balance`),
  }));
  assertClose(holdings.reduce((s, h) => s + h.valueAud, 0), num(balance, "Aware balance"), "Aware");

  const asAt = body.match(/as of (\d{1,2} [A-Za-z]{3,9}),? (\d{4})/);
  if (!asAt) fail("Aware: couldn't find the 'as of' date under the balance");
  return { holdings, source: { platform: "Aware Super", asAt: isoDate(`${asAt[1]} ${asAt[2]}`, "Aware") } };
}

function readCash(): { holdings: RawHolding[]; source: SourceInfo } | null {
  if (!existsSync(FILES.cash)) return null;
  let accounts: unknown;
  try {
    accounts = JSON.parse(readFileSync(FILES.cash, "utf8"));
  } catch (e) {
    fail(`Cash: cash_accounts.json isn't valid JSON (${(e as Error).message})`);
  }
  if (!Array.isArray(accounts)) fail('Cash: cash_accounts.json should be a list of { "name", "amount_aud" }');
  const holdings: RawHolding[] = accounts.map((a, i) => {
    if (typeof a?.name !== "string" || typeof a?.amount_aud !== "number" || a.amount_aud < 0) {
      fail(`Cash: entry ${i} needs a "name" string and a non-negative "amount_aud" number`);
    }
    num(String(a.amount_aud), `cash ${a.name}`); // recorded for the leak audit
    return { name: a.name, ticker: null, platform: "Cash account", category: "cash", valueAud: a.amount_aud };
  });
  const asAt = localIsoDate(statSync(FILES.cash).mtime);
  return { holdings: holdings.filter((h) => h.valueAud > 0), source: { platform: "Cash accounts", asAt } };
}

interface FundInfo {
  name?: string;
  asAt: string;
  source: string;
  weights: Partial<Record<Region, number>>;
}

function readFunds(): { funds: Record<string, FundInfo> } {
  return JSON.parse(readFileSync(FILES.funds, "utf8"));
}

/** Swaps the platform's short name for the issuer's official one where funds.json has it. */
function officialNames(holdings: RawHolding[]): RawHolding[] {
  const { funds } = readFunds();
  return holdings.map((h) => ({ ...h, name: (h.ticker && funds[h.ticker]?.name) || h.name }));
}

/** Looks the brokerage holdings through to each ETF's published country weights. */
function brokerageRegions(brokerage: RawHolding[]): Snapshot["brokerageRegions"] {
  const data = readFunds();
  const total = brokerage.reduce((s, h) => s + h.valueAud, 0);
  const exposure: Record<Region, number> = { us: 0, au: 0, jp: 0, row: 0 };
  for (const h of brokerage) {
    const fund = h.ticker ? data.funds[h.ticker] : undefined;
    if (!fund) fail(`Regions: no country weights for ${h.ticker ?? h.name}. Add it to funds.json.`);
    const listed = (["us", "au", "jp"] as const).reduce((s, r) => s + (fund.weights[r] ?? 0), 0);
    if (listed > 100.01) fail(`Regions: ${h.ticker} weights add up to more than 100%`);
    const share = h.valueAud / total;
    for (const r of ["us", "au", "jp"] as const) exposure[r] += share * (fund.weights[r] ?? 0);
    exposure.row += share * (100 - listed);
  }
  const regions = Object.keys(REGION_LABELS) as Region[];
  const rounded = percentages(regions.map((r) => exposure[r]));
  const slices: RegionSlice[] = regions.map((r, i) => ({ region: r, label: REGION_LABELS[r], pct: rounded[i] }));
  const sources = brokerage.map((h) => {
    const f = data.funds[h.ticker!];
    return { ticker: h.ticker!, asAt: f.asAt, url: f.source };
  });
  return { slices, sources };
}

function readShareworks(): { holdings: RawHolding[]; source: SourceInfo } {
  const root = load(FILES.shareworks, "Shareworks");

  // "Transaction View" tab: Grant | Reason | Price | Currency | Granted | Accumulated | Outstanding units | Estimated benefit
  const table = root.querySelector("#div_eePortfolioView_0 table.sw-datatable");
  if (!table) fail("Shareworks: couldn't find the RSU table in the account summary frame");
  const headings = table.querySelectorAll("th").map(text);
  for (const h of ["Grant Name", "Share Units Outstanding", "Number of Units", "Estimated Benefit"]) {
    if (!headings.includes(h)) fail(`Shareworks: no "${h}" heading (found: ${headings.join(", ")})`);
  }

  const rows = table.querySelectorAll("tr").filter((r) => r.querySelector("a.view-grant-link"));
  if (rows.length === 0) fail("Shareworks: no RSU grants found");
  let units = 0;
  let value = 0;
  for (const row of rows) {
    const cells = row.querySelectorAll(":scope > td").map(text);
    if (cells.length !== 8) fail(`Shareworks: expected 8 cells per grant row, got ${cells.length}`);
    const benefit = cells[7];
    if (!benefit.endsWith("AUD")) fail(`Shareworks: estimated benefit isn't in AUD ("${benefit}"). Set display currency to Australian Dollars.`);
    units += num(cells[6], "RSU units outstanding");
    value += num(benefit, "RSU estimated benefit");
  }

  // Totals row: the last row of the table, without a grant link.
  const allRows = table.querySelectorAll("tr");
  const totals = allRows[allRows.length - 1].querySelectorAll(":scope > td").map(text);
  assertClose(value, num(totals[totals.length - 1], "RSU total benefit"), "Shareworks");
  assertClose(units, num(totals[totals.length - 2], "RSU total units"), "Shareworks units", 0);

  // The frame carries no as-at date; use when it was saved.
  const asAt = localIsoDate(statSync(FILES.shareworks).mtime);
  return {
    holdings: [
      {
        name: "Atlassian Corporation",
        ticker: "TEAM:NASDAQ",
        platform: "Shareworks",
        category: "rsu",
        valueAud: value,
      },
    ],
    source: { platform: "Shareworks", asAt },
  };
}

// ---------------------------------------------------------------------------
// weights

/** Percentages to 2dp that add up to exactly 100 (largest remainder). */
function percentages(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  const raw = values.map((v) => (v / total) * 10000);
  const floored = raw.map(Math.floor);
  let left = 10000 - floored.reduce((a, b) => a + b, 0);
  raw
    .map((r, i) => ({ i, rem: r - floored[i] }))
    .sort((a, b) => b.rem - a.rem)
    .forEach(({ i }) => {
      if (left-- > 0) floored[i]++;
    });
  return floored.map((v) => v / 100);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function build(): Snapshot {
  const cfs = readCfs();
  const sharesight = readSharesight();
  sharesight.holdings = officialNames(sharesight.holdings);
  const shareworks = readShareworks();
  const aware = readAware();
  if (!aware) console.warn("! No inputs/aware.html, leaving Aware super out");
  const cash = readCash();
  if (!cash) console.warn("! No inputs/cash_accounts.json, leaving cash out");

  const raw = [
    ...sharesight.holdings,
    ...cfs.holdings,
    ...(aware?.holdings ?? []),
    ...shareworks.holdings,
    ...(cash?.holdings ?? []),
  ];
  const owned = raw.filter((h) => !CATEGORY_META[h.category].unvested);

  const ofTotal = percentages(raw.map((h) => h.valueAud));
  const ofOwned = percentages(owned.map((h) => h.valueAud));

  const holdings: Holding[] = raw.map((h, i) => {
    const meta = CATEGORY_META[h.category];
    const ownedIndex = owned.indexOf(h);
    return {
      id: slug(`${h.category}-${h.platform}-${h.ticker ?? h.name}`),
      name: h.name,
      ticker: h.ticker,
      platform: h.platform,
      category: h.category,
      restricted: meta.restricted,
      unvested: meta.unvested,
      pctOfTotal: ofTotal[i],
      pctOfOwned: ownedIndex >= 0 ? ofOwned[ownedIndex] : null,
    };
  });

  const categories: CategorySummary[] = (Object.keys(CATEGORY_META) as Category[])
    .map((category) => {
      const rows = holdings.filter((h) => h.category === category);
      if (rows.length === 0) return null;
      const meta = CATEGORY_META[category];
      return {
        category,
        label: meta.label,
        access: meta.access,
        pctOfTotal: round2(rows.reduce((s, h) => s + h.pctOfTotal, 0)),
        pctOfOwned: meta.unvested ? null : round2(rows.reduce((s, h) => s + (h.pctOfOwned ?? 0), 0)),
      };
    })
    .filter((c): c is CategorySummary => c !== null);

  const sources = [
    sharesight.source,
    cfs.source,
    ...(aware ? [aware.source] : []),
    shareworks.source,
    ...(cash ? [cash.source] : []),
  ];
  return {
    date: sources.map((s) => s.asAt).sort().at(-1)!,
    sources,
    categories,
    holdings,
    brokerageRegions: brokerageRegions(sharesight.holdings),
  };
}

// ---------------------------------------------------------------------------
// leak audit

function audit(json: string) {
  const problems: string[] = [];
  if (json.includes("$")) problems.push("contains a '$'");
  if (/[^\s"@]+@[^\s"@]+\.[a-z]{2,}/i.test(json)) problems.push("contains something that looks like an email address");
  const longDigits = json.match(/\d{5,}/g);
  if (longDigits) problems.push(`contains long digit runs (ids or amounts?): ${longDigits.join(", ")}`);
  for (const s of sensitive) {
    if (s.replace(/\D/g, "").length >= 4 && json.includes(s)) problems.push(`contains a raw figure from the inputs: ${s}`);
  }
  if (problems.length) fail(`Refusing to write the snapshot, it may leak data:\n  - ${problems.join("\n  - ")}`);
}

// ---------------------------------------------------------------------------

function writeIndex() {
  const files = readdirSync(OUTPUTS)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .reverse();
  const lines = [
    "// Generated by ../process.mts. Do not edit.",
    'import type { Snapshot } from "../types";',
    ...files.map((f, i) => `import s${i} from "./${f}";`),
    "",
    "/** Newest first. */",
    `export const snapshots = [${files.map((_, i) => `s${i}`).join(", ")}] as Snapshot[];`,
    "",
  ];
  writeFileSync(join(OUTPUTS, "index.ts"), lines.join("\n"));
}

const snapshot = build();
const json = JSON.stringify(snapshot, null, 2) + "\n";
audit(json);
mkdirSync(OUTPUTS, { recursive: true });
const outFile = join(OUTPUTS, `${snapshot.date}.json`);
writeFileSync(outFile, json);
writeIndex();

console.log(`✓ Wrote ${outFile}`);
for (const s of snapshot.sources) console.log(`  ${s.platform.padEnd(22)} as at ${s.asAt}`);
console.log();
for (const h of snapshot.holdings) {
  console.log(
    `  ${(h.ticker ?? "").padEnd(12)} ${h.name.slice(0, 44).padEnd(44)} ${h.pctOfTotal.toFixed(2).padStart(6)}%  owned ${h.pctOfOwned?.toFixed(2).padStart(6) ?? "     -"}%`,
  );
}
