// One-off generator for the landing-page heatmap carousel: renders one
// transparent PNG per venue (Liverpool vs Tottenham, home outcome) from the
// processed parquet slice, on a SHARED log scale so depth is comparable
// across venues (the dashboard normalizes per venue — see
// charts/compareHeatmap.ts). Re-run with:
//   bun scripts/generate-landing-heatmaps.ts
// Output: src/assets/landing/liverpool-heatmaps/<slug>.png
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { parquetReadObjects } from "hyparquet";
import { compressors } from "hyparquet-compressors";
import type {
  BookRow,
  GameMeta,
} from "../src/features/soccer-depth/shared/types";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SLUG = "liverpool-vs-tottenham";
const OUT_DIR = join(ROOT, "src/assets/landing/liverpool-heatmaps");

const VENUES = [
  "polymarket",
  "hyperliquid",
  "pascal",
  "predictfun",
  "sxbet",
  "magicmarkets",
] as const;

const COLS = 160;
const PRICE_BINS = 50; // 2¢ bins over 0–100¢
const WIDTH = 840;
const HEIGHT = 420;
const CELL_W = WIDTH / COLS;
const CELL_H = HEIGHT / PRICE_BINS;
const ALPHA_SCALE = 2.2; // mirrors COMPARE_HEATMAP.alphaScale
const BID = "#0d9488";
const ASK = "#e11d48";
const MARK = "#71717a";

const meta = JSON.parse(
  await readFile(
    join(ROOT, `src/features/soccer-depth/data/processed/${SLUG}/meta.json`),
    "utf8",
  ),
) as GameMeta;
const venueIndex = new Map(meta.venues.map((v) => [v.slug, v.index]));
const {
  kickoff_sec: ko,
  half_time_sec: ht,
  second_half_sec: sh,
  full_time_sec: ft,
} = meta.phases;
const goalTimes = meta.events
  .filter((e) => e.type === "GOAL")
  .map((e) => e.t_sec);
const xAt = (t: number) => ((t - ko) / (ft - ko)) * WIDTH;

const buffer = await readFile(
  join(ROOT, `src/features/soccer-depth/data/processed/${SLUG}/home.parquet`),
);
// Node Buffers can share a pooled ArrayBuffer, so slice via byteOffset —
// same AsyncBuffer shape as src/features/soccer-depth/data/parquetLoader.ts.
const bytes = buffer.buffer.slice(
  buffer.byteOffset,
  buffer.byteOffset + buffer.byteLength,
);
const file = {
  byteLength: bytes.byteLength,
  slice: (start: number, end?: number) => bytes.slice(start, end),
};
const rows = (await parquetReadObjects({
  file,
  compressors,
})) as unknown as BookRow[];
const byVenueSecond = new Map<string, BookRow>();
for (const row of rows) byVenueSecond.set(`${row.venue}:${row.t}`, row);
const rowAt = (slug: string, t: number) =>
  byVenueSecond.get(`${venueIndex.get(slug)}:${t}`) ?? null;

// Aggregated (2¢) bid/ask notional per venue/column/price-bin, bottom bin first.
const aggregated = new Map<
  string,
  { bid: number[][]; ask: number[][]; mids: Array<number | null> }
>();
let globalMax = 0;
for (const slug of VENUES) {
  const bid: number[][] = [];
  const ask: number[][] = [];
  const mids: Array<number | null> = [];
  for (let c = 0; c < COLS; c++) {
    const t = Math.round(ko + (c * (ft - ko)) / (COLS - 1));
    const row = rowAt(slug, t);
    const bidCol = new Array(PRICE_BINS).fill(0);
    const askCol = new Array(PRICE_BINS).fill(0);
    if (row) {
      for (let b = 0; b < PRICE_BINS; b++) {
        bidCol[b] =
          (row.heat_bins_bid_usd?.[2 * b] ?? 0) +
          (row.heat_bins_bid_usd?.[2 * b + 1] ?? 0);
        askCol[b] =
          (row.heat_bins_ask_usd?.[2 * b] ?? 0) +
          (row.heat_bins_ask_usd?.[2 * b + 1] ?? 0);
        globalMax = Math.max(globalMax, bidCol[b] + askCol[b]);
      }
    }
    bid.push(bidCol);
    ask.push(askCol);
    mids.push(row?.mid_c ?? null);
  }
  aggregated.set(slug, { bid, ask, mids });
}

const maxLog = Math.log1p(globalMax);
const alphaFor = (n: number) =>
  n > 0 ? Math.min(1, (Math.log1p(n) / maxLog) ** 2 * ALPHA_SCALE) : 0;

function renderSvg(slug: string): string {
  const { bid, ask, mids } = aggregated.get(slug)!;
  const rects: string[] = [];
  for (const [cols, color] of [
    [bid, BID],
    [ask, ASK],
  ] as const) {
    for (let c = 0; c < COLS; c++) {
      for (let b = 0; b < PRICE_BINS; b++) {
        const a = alphaFor(cols[c][b]);
        if (a <= 0.01) continue;
        rects.push(
          `<rect x="${(c * CELL_W).toFixed(2)}" y="${((PRICE_BINS - 1 - b) * CELL_H).toFixed(2)}" width="${CELL_W + 0.5}" height="${CELL_H + 0.5}" fill="${color}" fill-opacity="${a.toFixed(3)}"/>`,
        );
      }
    }
  }
  let d = "";
  mids.forEach((mid, c) => {
    if (mid == null || !Number.isFinite(mid)) return;
    const x = (c * CELL_W + CELL_W / 2).toFixed(1);
    const y = (((100 - mid) / 100) * HEIGHT).toFixed(1);
    d += `${d === "" || mids[c - 1] == null ? "M" : "L"}${x} ${y}`;
  });
  const goals = goalTimes
    .map(
      (t) =>
        `<line x1="${xAt(t).toFixed(1)}" y1="0" x2="${xAt(t).toFixed(1)}" y2="${HEIGHT}" stroke="${MARK}" stroke-width="1.5" stroke-dasharray="5 5" opacity="0.7"/>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}"><rect x="${xAt(ht).toFixed(1)}" y="0" width="${(xAt(sh) - xAt(ht)).toFixed(1)}" height="${HEIGHT}" fill="#ffffff" opacity="0.07"/>${rects.join("")}${goals}<path d="${d}" fill="none" stroke="${MARK}" stroke-width="2"/></svg>`;
}

await mkdir(OUT_DIR, { recursive: true });
const median = (xs: number[]) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
for (const slug of VENUES) {
  const svg = renderSvg(slug);
  const png = new Resvg(svg, { fitTo: { mode: "width", value: WIDTH } })
    .render()
    .asPng();
  await writeFile(join(OUT_DIR, `${slug}.png`), png);
  const v = venueIndex.get(slug)!;
  const inPlay = rows.filter(
    (r) => r.venue === v && r.t >= ko && r.t <= ft && r.mid_c != null,
  );
  const liqs = inPlay.map((r) => r.liq_5c_usd ?? 0);
  const spreads = inPlay
    .map((r) => r.touch_spread_c)
    .filter((x): x is number => x != null && Number.isFinite(x));
  console.log(
    slug,
    JSON.stringify({
      avgLiq5: Math.round(
        liqs.reduce((s, x) => s + x, 0) / Math.max(liqs.length, 1),
      ),
      medianLiq5: Math.round(median(liqs) ?? 0),
      medianSpread: Number((median(spreads) ?? 0).toFixed(2)),
    }),
  );
}
console.log(`globalMaxNotional=$${globalMax.toFixed(0)} -> ${OUT_DIR}`);
