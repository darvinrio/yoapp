# 010 - Resume page refresh

## Overall task

Bring the `/resume` page in line with the new resume PDF (`Darvin Raj P - DeFi Researcher.pdf`)
that was added to the repo: replace the stale experience data, add the new Polymarket
Analytics project, consolidate skills, and point the download link at the new file.

The page is driven by `src/data/resume.ts` and rendered by `src/pages/resume.astro`.

## Adjacent tasks (out of scope, noted for later)

- Site-wide copy still says "Analytics Engineer with 4 years": `src/components/BaseHead.astro`,
  `src/pages/llms.txt.ts`, `src/components/SiteFooter.astro`.
- Contact links still point at the `maybeYonas` persona handles (`x.com`, `dune.com`).
- The resume page description keeps the Yonas persona name by decision; only role and
  years-of-experience text change there.

## Decided values (key constants)

- New PDF public path: `/darvin-raj-p-defi-researcher.pdf`
- Current PDF file: `public/Darvin Raj P - DeFi Researcher.pdf` (renamed, not re-added)
- Page meta description: "Resume of Yonas (maybeYonas) - DeFi Researcher / Analytics Engineer
  with 5 years of DeFi data experience."
- Skills groups (single section, in this order): Languages & Querying; Data & Pipelines;
  Analysis; Visualization & Tools; Other.
- Period style stays consistent with the existing page: abbreviated month, en/em dash,
  e.g. "Apr 2024 - Feb 2026" (rendered as the current "Apr 2024 — Feb 2026").
- Education entries are unchanged and keep their CGPA scores (site shows more than the PDF).

## TODO list

Commit references are filled in as each task is completed and committed by the human.

- [ ] 1. Rename the PDF and fix the download link
  - Rename the file in `public/` to `darvin-raj-p-defi-researcher.pdf`.
  - Update the download link in `src/pages/resume.astro`.
  - Commit: (pending)
  - Human reviewer criterion: open `/resume`, click "download pdf", and the new DeFi
    Researcher PDF opens (no 404, no old Analytics Engineer file).

- [ ] 2. Replace the experience data
  - Swell Network: Data and Analytics Lead, Apr 2024 - Feb 2026, 6 bullets from the PDF.
  - PYOR: Data Analyst, Nov 2022 - Apr 2024, 5 bullets from the PDF.
  - Flipside: Data Analyst, Jul 2021 - Sep 2022, 3 bullets from the PDF.
  - Company strings match the PDF (no location suffix). Bullets verbatim from the PDF.
  - Commit: (pending)
  - Human reviewer criterion: the Experience column on `/resume` matches the PDF's
    EXPERIENCE section role by role and bullet by bullet.

- [ ] 3. Add the Projects section
  - New `ProjectEntry` shape (title + bullets) and a `projects` export in
    `src/data/resume.ts`.
  - Entry: "Independent Project - Polymarket Analytics" with its 5 bullets from the PDF.
  - Render it in `src/pages/resume.astro` under Experience with the same bullet markup.
  - Commit: (pending)
  - Human reviewer criterion: `/resume` shows a Projects heading under Experience with
    the Polymarket Analytics title and all 5 bullets.

- [ ] 4. Consolidate skills into one section
  - Replace the current `skills` and `stack` exports with the PDF's 5 groups.
  - Remove the Stack chip section from `src/pages/resume.astro`.
  - Commit: (pending)
  - Human reviewer criterion: `/resume` shows one Skills section with the 5 PDF groups
    and no empty or leftover Stack heading.

- [ ] 5. Update the page meta description
  - Apply the decided description string in `src/pages/resume.astro`.
  - Commit: (pending)
  - Human reviewer criterion: page source / social preview shows the new description
    (DeFi Researcher / Analytics Engineer, 5 years), Yonas persona name kept.

## Zero code

No code is included in this spec. Implementation details live in the diff of each task.
