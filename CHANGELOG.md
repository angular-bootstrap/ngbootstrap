# Changelog

Published history is preserved below. See [release notes](RELEASE_NOTES.md) for the current summary and [release checklist](https://github.com/angular-bootstrap/ngbootstrap/blob/main/RELEASE_PLAN.md) for maintainer verification.

## 2.8.0

- Add the standalone Angular Scheduler with day, week, month, multi-week, timeline, agenda, year and custom views.
- Bind local or remote appointments, group by resource, configure view templates and persist edits through application-owned handlers.
- Support timezone-aware recurrence, occurrence and series editing, keyboard navigation and optional paginated PDF agenda export.
- Existing components retain their public APIs and Angular 21/22 peers. Applications opt into editing, PDF generation and persistence.

## 2.7.1 - 2026-11-10

- Correct Typeahead virtual option positions and active-descendant identity; use application-scoped IDs for SSR/hydration.
- Keep chip removal named and return focus to the input. Let empty/rejected Tab and Shift+Tab leave chips; preserve IME composition.
- Correct DataGrid Ctrl+Home/End corner navigation, stale cell tab stops, removed-cell focus recovery, multiple-selection metadata, detail header naming and remote loading row indexes.
- Include the MIT LICENSE in the npm package and verify its contents during package validation.
- Update vulnerable build/test dependencies and Ask body-parser; an unpatched low-severity deepmerge advisory remains in Jest tooling.

## 2.7.0 - 2026-10-23

- Add standalone Numeric Input and Masked Input controls with Angular forms validation, labels, keyboard handling, fixed-mask parsing and shared theme tokens.
- Add Typeahead native-input naming inputs and named Splitter separators with pane relationships.

- Add standard/compact group heading display, an opt-in Group toolbar picker and grouping-level reorder actions with boundary checks and focus restoration.
- Add Tree visible-node navigation, roving focus, type-ahead and correctly owned child groups.
- Add orientation-aware Stepper arrows and Home/End navigation, respecting disabled steps and revisit restrictions.

## 2.6.0 - 2026-10-21

- Add optional stable-key expansion with `detailRowKey`, `expandedDetailKeys` and `expandedDetailKeysChange`, preserving expansion through paging, sorting and immutable data refreshes.
- Add Enter/Escape keyboard handoff for nested grids and isolate parent focus lookup from child cells.
- Add conditional detail rows, typed expansion notifications and idempotent current-page expand/collapse methods.
- Give detail disclosures grid-scoped IDs and relationships only to rendered targets; restore disclosure focus when collapsing focused detail content.
- Preserve existing templates, accordion mode and page-position expansion semantics. Details remain incompatible with pinned columns and flat remote virtual windows.
- Add regression coverage for nested grids, predicate changes, event counts, focus and virtual offsets.

## 2.5.2 - 2026-10-21

- Correct Typeahead suggestion semantics with option roles and listbox multi-selection state. Suggestions stay out of the tab order while the combobox retains active-descendant navigation.
- Add regression tests for option roles, tab stops and active-descendant relationships.
- Patch development-tool dependencies and remove the vulnerable legacy sprintf-js dependency from the coverage configuration loader.
- This patch does not claim complete WAI-ARIA or WCAG conformance; broader keyboard and focus improvements remain planned.

## 2.5.1 - 2026-10-04

- Remove the stale unpublished-version note from the npm README. No component or API changes.
- Reject that development note during release package validation.
- Update build-tool dependencies piscina, probe-image-size, and fast-uri to patched versions.

## 2.5.0 - 2026-09-29

- Extend scrolling with remote range requests, debounce/retry, custom loading cells,
  grouped rows, fixed-height details, expansion APIs, conditional height, endless
  notifications and row/column/item navigation. Non-scrollable mode uses one table.

- Add fixed-height DataGrid row virtualization for loaded data, named scroll modes, viewport height, overscan, and scrollToRow.
- Fix remote search notifications and prevent duplicate search subscriptions after column changes.
- Patch fast-uri in development dependencies.
- Preserve logical row indexes and keyboard focus across virtual windows.
- Keep boolean scroll inputs compatible; display a compatibility notice for variable-height workflows.

## 2.4.0 - 2026-09-27

- Remove the duplicate plus from the default Add label; both toolbar variants retain one decorative plus icon.

- Unify Add button styling across External and Toolbar editing and prevent duplicate Add controls when toolbar editing includes export actions.

- Atomic batch Undo/Redo with async validation, one directional batch event, conflict protection and bounded snapshots. Existing synchronous history APIs remain compatible.

- Add clipboard draft batches, typed conversion, atomic Apply/Discard, asynchronous
  validation and native toolbar tools.

- Add opt-in current-page cell ranges with keyboard extension, mouse dragging,
  selected-cell ARIA, theme tokens and localizable announcements.

## 2.3.0 - 2026-09-16

### Added

- Align grid header and body gutters when classic scrollbars reserve layout space.
- Add grid-scoped Undo/Redo keyboard shortcuts with opt-out, native text-editor protection and result announcements.
- Include committed existing-row edits in Undo/Redo, with rowSave historyAction events, validation and conflict protection.
- Add opt-in DataGrid configuration Undo/Redo with bounded history, duplicate suppression, active-editor protection and reactive availability signals.
- Versioned DataGrid snapshots, Date-safe serialization, `captureView()`, `restoreView()` and `viewChange`.
- Standalone Views control with save, update, rename, confirmed delete, initial reset and unsaved-change feedback.
- In-memory and opt-in local-storage adapters plus an asynchronous custom-persistence contract.
- Schema reconciliation, width/locking constraints, active-editor protection and one consolidated remote-data event per restoration.

### Fixed

- Browser layout measurements now wait until after rendering in Grid column sizing, Pager and Splitter.
- Shared grid/header semantics and row/rowgroup roles when drag/drop directives are present.
- Sort clearing emits the unified data state; view changes include visibility, order, resizing and auto-fit changes.

### Compatibility and ownership

- MIT throughout; no paid tier or new runtime dependency. Angular 21/22 peers and Bootstrap defaults remain supported.
- Views do not store rows, selection, expansion, drafts, callbacks, templates or themes. Storage is explicitly application-owned.
- See docs/guides/saved-views.md for APIs, accessibility limitations and planned future milestones.


- Updated Angular development dependencies to 22.1.7, ng-packagr to 22.1.1, and Zone.js to 0.16 to address development-dependency security advisories. These tooling fixes are included in this release; Angular peer ranges remain unchanged.

## 2.2.0 - 2026-09-16

### Added

- Five standalone, provider-independent AI controls: Prompt Box, AI Chat, Inline AI Prompt, AI Prompt workspace, and Smart Paste. Exported from the package root.
- Typed request, response, feedback, and reviewed-field events; application-owned streaming, cancellation, errors, and persistence.
- Shared `--ngb-*` theme tokens, Bootstrap defaults, optional Material/Tailwind variable mappings, and named palettes.
- Optional Tailwind v4 utility preset and token/theme integration documentation.

### Changed

- DataGrid consumes shared tokens and preserves theme values in portaled filter panels.
- Shared theme coverage for pagination/pager, stepper, splitter, tree, typeahead, chips, and drag/drop styles and JSON preview.
- AI controls provide keyboard instructions, busy-state focus continuity, expanded-panel relationships, live status announcements, and keyboard-focusable review regions.
- Release validation checks AI exports, theme assets, and optional Tailwind integration packaging.
- Patched vulnerable transitive build/test dependencies and synchronized the optional Tailwind peer in the lockfile.

### Compatibility

- Bootstrap remains the default; existing DataGrid theme selection remains supported.
- Angular peer range remains `>=21.0.0 <23.0.0`. No AI provider or Angular Material dependency.
- Tailwind is an optional peer, required only when compiling the utility integration.
- AI output is plain text. Attachments, voice, Markdown rendering, AI Grid features, and WebMCP are outside this release.

## 2.1.2 - 2026-07-27

### Fixed

- Removed an unused standalone directive import that created a circular DataGrid dependency and caused the published FESM bundle to throw `Cannot access 'Datagrid' before initialization` in Jest and other direct bundle-loading environments.

### Changed

- Extended release package verification to import the built FESM bundle and confirm that `Datagrid` and `NgbGridHighlightDirective` initialize and remain publicly exported.

### Compatibility

- No public component APIs, selectors, inputs, outputs, or Angular peer ranges changed.

## 2.1.1 - 2026-07-27

### Security

- Updated Angular 22, ng-packagr, Jest, ESLint, TypeScript tooling, and their transitive dependencies to patched compatible releases.
- Added targeted Jest dependency overrides to remove vulnerable legacy glob and brace-expansion paths without changing the published library API.
- Refreshed the pnpm lockfile so the complete library dependency graph reports no known vulnerabilities.

### Changed

- Updated the security audit command to include build and test dependencies while isolating the public library from any parent pnpm workspace.

### Fixed

- Removed a dead DataGrid test assignment surfaced by the updated ESLint rules.

## 2.1.0 - 2026-07-25

### Added

- Added DataGrid grouping with `groupable`, `group`, `groupChange`, and grouped `dataStateChange` support for local or manual/server-driven workflows.
- Added group panel interactions so users can group by dragging column headers, reorder grouped fields, and remove active groups without duplicating descriptors.
- Added grouped rendering helpers for nested group headers, expand/collapse behavior, aggregates, custom group header/footer templates, and sticky group headers/footers.
- Added grouping-focused docs, API coverage, examples, and library tests for grouping, aggregates, templates, and sticky group overlays.

### Changed

- Updated DataGrid docs and package positioning to emphasize Angular UI for data-heavy apps, including DataGrid depth and Angular-native Form Builder workflows.
- Expanded the public package README and release notes to document grouping, aggregate templates, and dependency-free export defaults more clearly.

### Fixed

- Fixed grouped sorting and grouped render paths so sorting continues to work correctly across grouping examples and grouped datasets.
- Fixed several DataGrid behavior regressions surfaced during the docs pass, including in-cell editing activation, sticky column behavior, and column reordering/data alignment.

## 2.0.3 - 2026-07-05

### Fixed

- Replaced the default PDF export implementation with a dependency-free browser PDF writer so Angular apps do not need jsPDF optional HTML/canvas dependencies for basic table export.
- Removed `jspdf` and `jspdf-autotable` from optional peer dependencies.

## 2.0.2 - 2026-07-05

### Fixed

- Fixed PDF export bundling by loading jsPDF from its browser UMD bundle, avoiding build-time resolution of jsPDF optional ESM dependencies.

## 2.0.1 - 2026-07-05

### Fixed

- Fixed `JsPdfAdapter` runtime loading in browser apps by allowing the bundler to resolve `jspdf` and `jspdf-autotable` from the consuming application.

## 2.0.0 - 2026-07-05

### Breaking Changes

- Removed the previous public spreadsheet adapter export.
- Replaced the DataGrid default Excel export implementation with `BrowserExcelExportAdapter`.

### Added

- Added `BrowserExcelExportAdapter`, a dependency-free browser workbook exporter that implements `ExcelExportAdapter`.
- Added tests for the browser Excel export adapter.
- Added documentation that explains why Excel export is dependency-free and when to provide a custom adapter.

### Changed

- DataGrid Excel export no longer depends on an unmaintained spreadsheet writer package.
- The default Excel export path generates an Excel-compatible SpreadsheetML workbook in the browser.
- Documentation now calls out the limitations of the default adapter: visible column values and basic scalar cell types only; no formulas, charts, pivot tables, merged cells, multiple sheets, workbook styling, or macro-enabled files.

### Migration

- Replace imports of the previous spreadsheet adapter with `BrowserExcelExportAdapter`.
- If your application needs advanced workbook generation, provide your own `ExcelExportAdapter` implementation.

```ts
import {
  BrowserExcelExportAdapter,
  ExcelExportAdapter,
} from '@angular-bootstrap/ngbootstrap';

providers: [
  { provide: ExcelExportAdapter, useClass: BrowserExcelExportAdapter },
];
```
