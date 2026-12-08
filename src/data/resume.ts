/** One role on the experience timeline. Bullets are achievement statements,
 *  written most-significant first, so the order in this file is the order a
 *  reader sees. */
export interface ExperienceEntry {
  role: string;
  company: string;
  period: string;
  bullets: string[];
}

/** One independent project. Shares the bullet treatment with a role. */
export interface ProjectEntry {
  title: string;
  bullets: string[];
}

/** A degree, its institution, and the two numbers worth showing next to it. */
export interface EducationEntry {
  degree: string;
  school: string;
  startYear: string;
  endYear: string;
  score: string;
}

/**
 * Group headings are keys rather than array entries so the label stays tied to
 * its tags, and the declaration order is the render order on /resume.
 */
export type SkillGroups = Record<string, string[]>;

export const skills: SkillGroups = {
  "Languages & Querying": ["SQL (Snowflake, ClickHouse, Trino, Spark, Dune)"],
  "Data & Pipelines": [
    "DBT",
    "Polars",
    "Pandas",
    "Numpy",
    "DuckDB",
    "Parquet",
    "materialized views",
    "ETL/ELT pipeline design",
    "event streaming",
  ],
  Analysis: [
    "Root-cause & reconciliation analysis",
    "financial/incentive modeling",
    "data-quality monitoring",
    "cohort analysis",
    "triage analysis",
  ],
  "Visualization & Tools": [
    "Dune",
    "Superset",
    "Plotly",
    "Cube",
    "Litestar",
    "Figma",
  ],
  Other: [
    "Technical documentation",
    "incident alerting",
    "cross-functional & external stakeholder communication",
    "technical training",
  ],
};

export const experience: ExperienceEntry[] = [
  {
    role: "Data and Analytics Lead",
    company: "Swell Network",
    period: "Apr 2024 — Feb 2026",
    bullets: [
      "Owned Python backend services serving real-time balance and yield data to a billion-dollar asset management platform's user-facing portfolio pages.",
      "Reindexed two years of historical integration data onto a new suite of indexing pipelines in 3 months, reducing p90 integration onboarding time by 78.6% (from 2 weeks to 3 days), with 75% of integrations shipping within 24 hours.",
      "Built a competitor intelligence pipeline, breaking down the yield strategies and liquidity-aware liquidation risk of 5 competitor Vault infrastructure products (Hyperbeat, Felix, Hyperlend, Harmonix, Kinetiq).",
      "Designed a standardized schema to combine data of 150+ DeFi integrations from 3 Lending protocols, 5 AMMs and 3 Yield Trading protocols, utilized by the Strategy team for allocation parameter optimization of earn Vaults.",
      "Built and maintained a suite of Reporting and Risk dashboards consumed by Strategy, Marketing, and Operations.",
      "Built an in-house CRM engine ingesting wallet labels for 5000+ wallets from Arkham, DeBank, Etherscan, Nansen and Twitter Data extraction.",
    ],
  },
  {
    role: "Data Analyst",
    company: "PYOR",
    period: "Nov 2022 — Apr 2024",
    bullets: [
      "Led a cross-functional team of 6 (analysts, engineers) to present an incentive-efficacy report to Arbitrum DAO, covering 200+ programs.",
      "Led a cross-functional team of 3 (analysts, engineers) to design and deploy dashboard tracking growth of Real-World Assets in Arbitrum.",
      "Built a control-group and metric-normalization methodology to isolate program-driven growth from a gas parameter driven growth.",
      "Ran recurring internal training sessions on onchain data fundamentals and EVM data event-log parsing for the wider analytics team.",
      "Maintained the DBT models and macros powering the company's core data product.",
    ],
  },
  {
    role: "Data Analyst",
    company: "Flipside",
    period: "Jul 2021 — Sep 2022",
    bullets: [
      "Analyzed Anchor Protocol lending dynamics and identified a structural funding imbalance roughly 6 months before a Terra ecosystem collapse.",
      "Devised a SQL-based recommendation workflow to suggest 10 activity-rich wallets daily, to populate NEAR portfolio dashboard defaults.",
      "Published Quantitative analysis on the depeg of bLUNA and bETH, and how TFL stepped into defending the Peg using on-chain trading data.",
    ],
  },
];

export const projects: ProjectEntry[] = [
  {
    title: "Independent Project - Polymarket Analytics",
    bullets: [
      "Built a six-signal composite scoring framework (P90 anomaly scores replacing z-scores for skewed data) over 1.03 billion trades, back-tested on 3 publicly reported insider cases with all 9 known wallets ranked in the top 5%.",
      "Rebuilt the Polymarket position ledger from scratch by reverse-engineering Solidity contracts and detecting 5 transaction types missed by existing datasets, expanding position coverage from 16M to 183M (+1,043%) and cutting material negative balances (< -1 share) from ~85K to 2 (-99.99%).",
      "Built an event-streaming architecture (per-exchange services normalizing trade events into a standard schema, consumed by a Parquet sink) to support downstream automation and strategy backtesting.",
      "Built a trading engine for arbitrage across Polymarket and Hyperliquid: dual-venue execution clients with standardized order quantization, IOC/FAK pair execution and a fill ledger with repair-or-unwind for single-side exposure.",
      "Built a Docker sandbox to run automated feedback loops leveraging Opencode and Pi agentic harnesses to optimize Arbitrage Bot.",
    ],
  },
];

export const education: EducationEntry[] = [
  {
    degree: "Master of Science - Physics",
    school: "Christ University",
    startYear: "2019",
    endYear: "2021",
    score: "8.52 CGPA",
  },
  {
    degree: "Bachelor of Science - Physics",
    school: "Christ University",
    startYear: "2016",
    endYear: "2019",
    score: "8.92 CGPA",
  },
];
