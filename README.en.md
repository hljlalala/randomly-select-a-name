# Random Name Drawer

A Vue 3 + Vite app for drawing names by group. It keeps the "no repeat within a round" behavior of the original single-file tool and adds Excel import and group selection.

## Features

- Draw one person per group; each round covers every member before repeating.
- Select which groups take part in a draw (select all / clear).
- Import `.xlsx`, `.xls` or `.csv` rosters with preview, validation and append/replace modes.
- Download a ready-to-use Excel template from the UI (also in `public/`).
- Persist roster, draw history and group selection in localStorage.
- Export all selected groups' results as one PNG long image, ready to save or share on mobile without stitching screenshots.

## Getting started

```bash
npm install
npm run dev
```

Build with `npm run build` (output in `dist/`) and preview with `npm run preview`.

## Excel format

Only the **first worksheet** is read. Clicking "Download template" first shows a usage guide (also kept in the workbook's 填写说明 sheet); the template itself only has a few demo rows. Add a new group by appending rows with a new group label (or adding a new column in the wide-sheet example). Use a `姓名 / 组别` (name / group) header, one person per row, or put group names in the first row with members listed below each group. Duplicate names within the same group are removed automatically.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run test:smoke` | Verify template and parser |
| `npm run generate:template` | Regenerate the Excel template |
