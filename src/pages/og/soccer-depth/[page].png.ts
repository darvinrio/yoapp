import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { APIContext } from "astro";
import {
  COLORS,
  footer,
  frame,
  header,
  loadFonts,
  renderPng,
} from "../../../lib/og-brand";

export const prerender = true;

const PAGES = {
  compare: {
    title: "Compare venues",
    description: "Compare soccer betting venues with replay and MP4 export.",
    footer: "soccer depth · compare venues",
  },
  "all-venue": {
    title: "All-venue match depth",
    description: "All-venue soccer match depth visualizer.",
    footer: "soccer depth · all-venue match depth",
  },
} as const;

type PageSlug = keyof typeof PAGES;

export function getStaticPaths() {
  return (Object.keys(PAGES) as PageSlug[]).map((page) => ({
    params: { page },
    props: { page },
  }));
}

const HEATMAP_DATA_URI = `data:image/png;base64,${readFileSync(
  join(process.cwd(), "src/assets/landing/liverpool-heatmaps/polymarket.png"),
).toString("base64")}`;

const VENUE_BLUE = "#60a5fa";

function venuePlate() {
  return {
    type: "div",
    props: {
      style: {
        display: "flex",
        flexDirection: "column",
        width: "480px",
        flexShrink: 0,
      },
      children: [
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              alignItems: "center",
              gap: "10px",
            },
            children: [
              {
                type: "div",
                props: {
                  style: {
                    width: "12px",
                    height: "12px",
                    borderRadius: "9999px",
                    backgroundColor: VENUE_BLUE,
                    flexShrink: 0,
                  },
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    display: "flex",
                    fontFamily: "Merriweather",
                    fontWeight: 700,
                    fontSize: "26px",
                    color: COLORS.textPrimary,
                  },
                  children: "Polymarket",
                },
              },
            ],
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              marginTop: "8px",
              fontFamily: "JetBrains Mono",
              fontSize: "15px",
              color: COLORS.textMuted,
            },
            children: "avg $233k within 5¢ of mid · median spread 1.0¢",
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              marginTop: "14px",
              border: `1px solid ${COLORS.divider}`,
            },
            children: [
              {
                type: "img",
                props: {
                  src: HEATMAP_DATA_URI,
                  width: 480,
                  height: 240,
                  style: {
                    display: "flex",
                    width: "480px",
                    height: "240px",
                  },
                },
              },
            ],
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              marginTop: "10px",
              fontFamily: "JetBrains Mono",
              fontSize: "14px",
              color: COLORS.textMuted,
            },
            children: "dashed lines = goals · teal bids, red asks",
          },
        },
      ],
    },
  };
}

export async function GET({ props }: APIContext) {
  const { page } = props as { page: PageSlug };
  const meta = PAGES[page];

  const element = frame([
    header(),
    {
      type: "div",
      props: {
        style: {
          display: "flex",
          alignItems: "center",
          gap: "40px",
          marginTop: "16px",
          marginBottom: "24px",
        },
        children: [
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                flexDirection: "column",
                flex: "1",
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: {
                      display: "flex",
                      fontFamily: "JetBrains Mono",
                      fontSize: "14px",
                      color: COLORS.accent,
                    },
                    children:
                      "Liverpool 2–1 Tottenham · home outcome · full match",
                  },
                },
                {
                  type: "div",
                  props: {
                    style: {
                      display: "flex",
                      marginTop: "14px",
                      fontFamily: "Merriweather",
                      fontWeight: 700,
                      fontSize: "52px",
                      lineHeight: "1.15",
                      color: COLORS.textPrimary,
                    },
                    children: meta.title,
                  },
                },
                {
                  type: "div",
                  props: {
                    style: {
                      display: "flex",
                      marginTop: "16px",
                      fontFamily: "JetBrains Mono",
                      fontSize: "18px",
                      lineHeight: "1.5",
                      color: COLORS.textMuted,
                    },
                    children: meta.description,
                  },
                },
              ],
            },
          },
          venuePlate(),
        ],
      },
    },
    footer(meta.footer),
  ]);

  const png = await renderPng(element, loadFonts());

  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png" },
  });
}
