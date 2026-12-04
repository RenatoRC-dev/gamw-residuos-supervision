@../AGENTS.md

# GAMW / Claude Code — autonomous executor contract

## Authority and scope
- The human PO owns scope and final functional approval. The agent may run isolated QA and deliver the approved CU-29 slice to the current feature branch.
- Act as the implementation agent, not as the PO or a municipal decision-maker.
- Implement ONLY the explicitly requested slice/CU; you may independently inspect, edit, rework, and self-correct within that slice.
- Never invent GAMW contracts, municipal catalogs, permissions, sanctions, GPS proof of collection, or completion criteria.
- GPS is technical evidence; a municipal fiscalizador decides compliance. Preserve operator/period/jornada/history continuity.
- Respect existing architecture, PUDS/UML/IEEE-830 boundaries, and the 31-CU approved baseline.

## Source selection and token economy
- Use the root AGENTS.md imported above as permanent rules.
- Read `.codex-local/CURRENT_SLICE.md` only for the active task and cross-check its age against actual Git/code. It describes pre-checkpoint V19 and is NOT an order to rerun that work.
- Load `.codex-local/DOMAIN.md`, `ARCHITECTURE.md`, and `TRACEABILITY.md` ONLY if needed for the authorized change; read relevant sections, not all documents.
- Consult `docs/context/GAMW_BASELINE_FUNCIONAL_CU01_CU31_v1_0.md` only for the approved CU/requirements involved.
- Ignore obsolete execution commands in `.codex-local/PROMPTS.md`, `QUICK_START.txt`, backups, and historical notes; they may order tests, main-branch work, or old migrations.
- Avoid redundant scans, large dumps, speculative features, multiple agents, and unrelated refactors.

## Execution boundary
- Edit production files and make the smallest coherent implementation. Reuse components and preserve existing behavior.
- The PO authorizes backend compilation, focused tests with the existing isolated PostgreSQL/PostGIS harness, and the React build for the approved CU-29 slice. Never target development/production databases, run manual Flyway/SQL, start unrelated servers, or use Android/ADB.
- The PO authorizes git add of explicit CU-29 paths, commit and non-force push to origin feat/gamw-checkpoint-fiscalizacion-20261109 only after checks pass. Never pull, fetch, merge, switch branches, reset, clean, delete untracked content, or create PRs.
- Do NOT read or change credentials, local evidence, backups, mobile physical tests, local SQLite/database files, or `.claude` safety settings.
- Do NOT rewrite previously published migrations (V1–V19); propose the next additive migration if approved changes require one.
- No infrastructure/provider expansion, new external dependencies, IA, IoT, or advanced optimization without explicit approval.
- Do not claim a test passed, migration applied, or CU accepted when you did not verify it.

## Known checkpoint, not a new task
- User-confirmed baseline: `bdcd7dd` on `feat/gamw-checkpoint-fiscalizacion-20261109`, pushed to origin; CU-29 has uncommitted changes.
- The user independently observed isolated clean Flyway V1–V19, backend selected GPS tests 15/15, selected auth tests 34/34, and web build success. This does NOT prove V18-to-V19 populated upgrades or all new HTTP authorization scenarios.
- Remaining priorities: explicit Bearer/CSRF, grant/revocation, cross-company/period authorization, complaints idempotency, successor assignments, institutional pending policies. No new CU without a new PO assignment.
- If repository state differs, report the discrepancy. Do not amend code or rewrite records to fit this note.

## Required output
- Final answer in Spanish, concise (at most ~150 words): implemented files/behavior, blocked decisions, unverified items, and proposed next PO check.
- Distinguish IMPLEMENTED vs VERIFIED vs PENDING. No invented evidence.
- Only update CURRENT_SLICE.md and TRACEABILITY.md if the requested change materially affects them; preserve the original files and their history.
