---
name: civitraza-product-ux
description: Mandatory CiviTraza GovTech product-design and implementation quality gate for existing React, GIS and Flutter screens. Use when modifying any interface, navigation, operational directory, form, dashboard or map.
---

# CiviTraza product UX

Read `docs/ui-ux/CIVITRAZA_ESTANDAR_PRODUCTO.md` and `docs/ui-ux/CIVITRAZA_MATRIZ_PANTALLAS.md` before changing screens. Use `docs/ui-ux/CIVITRAZA_REFERENCIA_VISUAL.html` as an original visual direction, not as production code. The user's current requirements and security boundaries outrank this skill. Consult `docs/requisitos/CR_JORNADA_COLECTIVA.md` before changing scheduling semantics.

## Workflow
1. Inspect the current working tree, existing components and actual route registry; preserve Codex/Claude work and approved branding. Do not restart an audit.
2. Identify actor, task, entry, decision, action, result, failure and next action. Choose a directory, workspace, detail or focused form pattern. Never merely restyle a document-like page.
3. Implement shared tokens and reusable primitives in the existing UI layer. No second shell, duplicate modules, legacy DEMO UI, incompatible framework migration or hardcoded production data.
4. Implement complete screen groups from the matrix; maintain a concise checklist of real routes and permissions. Record missing routes/variants rather than claiming full coverage.
5. Confirm actual rendered behavior: selected record appears immediately beside the list or in a drawer; filters query the intended dataset; no hidden writes for read-only users; no visible technical jargon. Check 1440, 1024 and 390 CSS pixels (at 100% zoom); mobile Flutter separately.
6. Preserve E2E business assertions, update only obsolete selectors or add tests for new behavior. Use existing isolated harness; never reset persistent QA/DEMO. User performs visual acceptance; no mass screenshots or repeated broad audits.
7. Report implemented screen groups, exact tests and genuine limitations in Spanish. No claim of acceptance merely because tests compile. No stage/commit/push unless explicitly authorized.

## Non-negotiable
- One product, shared source, QA and DEMO parity; preserve data, credentials, permissions, histories and migrations.
- Use effective server capabilities, not role-name guesses. No automatic compliance, fake results or official policy inventions.
- GPS location, internet and synchronization are separate; no inferred paths presented as observed samples.
- Vehicle/driver context must come from the assignment linked to the last GPS sample (or an authorized execution event), not a later resource reassignment. Break rendered paths/distances at assignment changes as well as temporal gaps. Preserve original samples.
- Company monitoring and trajectory lists must apply the same period/history/revocation predicates as their detail APIs **before pagination**. A GPS grant does not authorize municipal personnel lookup; use the authorized operational context.
- CR-JOR-01: use the persisted `jornada_colectiva` parent (V29) for coordinated planning. Existing `jornada` IDs remain individual services and retain execution/GPS/offline contracts. NULL membership means ungrouped legacy; never infer membership from dates. Company users retain period-scoped individual APIs, without a global collective catalog.
- Inter is bundled in `apps/web/public/fonts/inter/` with OFL. Verify the loaded font, source parity in QA/DEMO and CSS precedence after lazy navigation. A dev-server restart does not prove that its backend contains the current contracts/migrations.
- Mobile GIS must put the map before the vehicle directory and disclose secondary filters on demand. Check a fresh mobile context as well as desktop resizing; disclosure state can persist during resizing.
- Fix real functional defects when demonstrated. No unrelated refactors or new product features.


## Component and report acceptance
- Measure populated GIS map, inspector and selector dimensions at 1920/1440/1024/768/390. Document overflow alone is insufficient. Use scoped min-width:0 grids, stacked inspector values, collapsible directory and mobile sheets; account for sticky headers when scrolling to the map.
- Shared single-value selection must stay compact. Search dialog/popover uses top layer, keyboard/Escape, cancellation, bounded pagination, automatic close and selected summary. Preserve filters and authoritative membership.
- Initialize own map sources on style.load; tile/network failure must not suppress operational geometry. Keep attribution and honest availability states.
- Institutional preview/PDF/DOCX use one server-authorized data model. Validate files by parsing actual contents, editable Word tables, multipage headers/pages, filter values and denials. Never infer compliance or fabricate map snapshots, signatures or official approval. Mark synthetic DEMO on every exported document.
- Mobile GPS, Internet observation and acknowledged synchronization are independent statuses; device acceptance cannot be inferred from APK build or widget tests.
