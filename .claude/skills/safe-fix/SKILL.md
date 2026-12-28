---
name: safe-fix
description: Mandatory workflow for fixing bugs or changing existing code anywhere in this React Frontend repository. It traces the current implementation, performs impact analysis, identifies related Playwright tests, waits for the user's approval, makes the smallest possible change, checks git diff for unintended edits, and runs lint, build, and related tests. Use it whenever the user reports a bug, says something is broken, not working or wrong, or asks to fix, change, update, adjust or enhance existing behaviour, even for a small or quick fix, and before editing any application source file.
---

# Safe Fix

Goal: Fix exactly what was asked and nothing else, and prove that existing functionality still works.

Existing functionality matters more than elegance.

## Ground Rules (Apply to Every Phase)

1. **Approval control.** A bug report or change request is not approval to implement. It only starts Phase 1.

   Do not edit any application source file until the user has seen your Phase 2 analysis (root cause, proposed fix, affected files, regression risks) and replied with explicit approval.

   Phrases like "fix it" or "please fix" in the original request do not count as approval.

   If the user changes the requirement, redo Phase 2 for the new scope.

2. **Never assume file paths.**

   Every path in this skill, CLAUDE.md and other project skills is a guide, not a fact.

   Confirm each file and folder exists with Glob/Grep/Read before citing it, planning it or editing it.

   Follow the actual project structure and existing React architecture.

3. **Protect pre-existing work.**

   Files that were already modified or untracked before this session belong to the user.

   Never overwrite, revert, reformat, stage or clean them up, even if they look wrong or unrelated.

4. **No git writes.**

   Never commit, push, stash, reset, restore, checkout files, merge or rebase.

   Leave every change in the working tree for the user to review.

5. **No silent scope growth.**

   If the fix needs a file, shared component or behaviour change that wasn't in the approved plan, stop, explain why, and ask before continuing.

6. **Frontend only.**

   This repository contains only Frontend application code.

   Never assume a Backend, Spring Boot, Java, MongoDB, REST controller, service or repository implementation exists in this project.

   Work only with the actual Frontend code and the APIs it consumes.

   Do not modify external backend systems or API contracts unless explicitly requested and approved.

---

## Phase 0: Establish the Git Baseline (Read-Only)

Before investigating, find out what was already changed before this session.

- If the SessionStart hook ran, its message ("Git baseline: ... already modified or untracked before this session") lists those files.
- The hook may keep its record in `.git/claude-baseline.json`.
- Do not assume that file exists or is current.
- If you saw no hook message, or the file is missing or belongs to another session, run:

`git status --short --untracked-files=all`

- Treat every listed file as pre-existing.
- Do not create or edit `.git/claude-baseline.json` yourself. Only the hook writes it.
- If a file you need to change is already modified, tell the user in Phase 2.
- Edit only the specific lines required and preserve existing uncommitted changes exactly.

---

## Phase 1: Investigate (Read-Only; No Edits)

### 1. Restate the problem

Explain in one or two sentences:

- Expected behaviour.
- Actual behaviour.
- Screen or component involved.
- User role or condition, if relevant.

### 2. Inspect the actual project structure

Identify the actual structure using Glob, Grep and Read.

Inspect relevant areas such as:

- `src/`
- `src/router/`
- `src/screens/` or `src/Main/`
- `src/components/`
- `src/hooks/`
- `src/utils/`
- `src/api/` or `src/apiServices/`
- `src/reducers/` or `src/store/`
- `src/config/`

These are examples only. Verify the actual structure before using any path.

### 3. Trace the complete Frontend flow

Trace the actual execution flow from the UI to the API and back.

Typical flow (verify before relying on it):

Route → Screen → Components → Hooks → State management → API function → API response → UI rendering.

Inspect:

- Route configuration.
- Screen implementation.
- Component hierarchy.
- Props and callback flow.
- State management (useState, Context, Redux, Zustand, etc.).
- React hooks and custom hooks.
- API service functions and endpoint constants.
- Request payloads and response handling.
- Conditional rendering.
- Loading, error and empty states.
- Authentication and role-based UI behaviour, if applicable.

Do not assume the project uses a particular library or architecture.

### 4. Shared-code impact

For every component, hook, utility, reducer, store, API function or endpoint constant that might be changed:

- Grep for all callers and importers across the actual Frontend source.
- Identify whether the item is shared.
- Map every caller to its respective screen or functionality.
- Check whether the proposed change could affect other screens.

Prefer fixing the issue inside the specific screen or caller instead of modifying shared code when both approaches solve the problem equally well.

Changing shared code requires explicit approval of the impact listed in Phase 2.

### 5. Find related tests

Frontend tests:

- Inspect `e2e/`, `tests/`, `__tests__/` and other actual test folders.
- Search for the screen name, route path, component name, API path and important UI text.
- Check for:
  - `playwright.config.*`
  - `vitest.config.*`
  - `jest.config.*`
  - Existing test setup and helpers.

Reuse existing tests and helpers.

Do not write new tests or change test configuration unless the user asks or explicitly approves it.

If no related test exists, say so explicitly.

### 6. Record a test baseline

Before editing:

- Run related existing tests where safe.
- Record their current pass/fail status.
- Check the current lint status of files planned for modification.
- Identify pre-existing errors.
- Do not modify tests just to make them pass.

If tests perform actions against a shared backend or external service, ask the user before running them.

### 7. Find the root cause

Identify the exact file, line or condition responsible for the issue.

Explain why the current implementation produces the actual behaviour.

If the root cause cannot be confirmed, clearly state what is still unknown.

Never guess and immediately implement a fix.

---

## Phase 2: Impact Analysis → STOP for Approval

Present the following analysis to the user.

Do not edit any application source file until the user explicitly approves the plan.

### Root cause

`<verified file path and line — explain what is wrong and why>`

### Proposed fix

`<smallest possible change in plain language>`

### Files to modify

All paths must be verified to exist.

| File | Change | Already modified before this session? |
|---|---|---|
| | | |

### Shared code impact

| Shared item | Callers (file) | Affected screen | Behaviour change |
|---|---|---|---|
| | | | |

If no shared code is involved, explicitly mention that.

### Needs explicit approval (if any)

- Shared component / hook / utility / API service / router / store change: Which item?
- API request or response handling change: Which API function and behaviour?
- UI design change: Which screen or component?
- New dependency or configuration change: Which dependency or configuration?

### Regression risks

Explain what else could break and identify affected screens, components or flows.

### Validation plan

- **Lint:** Changed files only.
- **Build:** `npm run build`
- **Related tests:** Existing Playwright/Vitest/Jest test files, or "None found".
- **Test baseline before the change:** Pass/fail per test, or not run with the reason.
- **Manual checks:** Screens and user flows to verify.

**Approve this plan to proceed?**

STOP HERE AND WAIT FOR USER APPROVAL.

---

## Phase 3: Implement (Only After Approval)

- Edit only the approved files.
- Use Edit/Write tools.
- Never use sed, heredoc or Set-Content for source modifications.
- Make the smallest possible change.
- Follow the existing coding style and architecture.
- Preserve existing component props, function parameters, return shapes and default behaviour.
- Do not refactor unrelated code.
- Do not rename existing components or variables unnecessarily.
- Do not reorder imports or reformat unrelated code.
- Do not introduce unnecessary dependencies.
- Do not add dummy, mock or hard-coded data in place of real API data.
- Do not modify `.env*`, package configuration or build configuration without approval.
- Do not change shared components unless explicitly approved.
- Preserve existing API integration and request/response structures.
- Do not introduce unnecessary API calls or new endpoints.
- Do not change unrelated UI design or existing functionality.

If the approved scope requires another file or a different behaviour change, stop and ask for approval again.

---

## Phase 4: Detect Unintended Changes

After implementation:

1. Run:

   `git status --short`

   `git diff --stat`

   `git diff`

2. Review every changed file and every changed line.
3. Compare all changes against the approved file list.
4. Every changed line must be explained by the requested fix.
5. Undo only unintended edits that you introduced yourself, using Edit tools.
6. Never undo pre-existing user changes.
7. Never use git checkout, git restore or git stash.
8. Compare against the Phase 0 baseline.
9. Confirm that no unapproved shared components, API integrations, configuration files or unrelated screens were changed.

If unexpected changes are detected in files modified by the user or another tool, do not overwrite them. Report them.

---

## Phase 5: Validate

Run applicable checks.

| Check | Command |
|---|---|
| Lint changed files | `npx eslint <file> <file>` |
| Build | `npm run build` |
| Playwright tests | `npx playwright test <spec>` |
| Vitest tests | `npx vitest run <spec>` |
| Jest tests | `npx jest <spec>` |

Use only the test framework actually configured in the project.

### Important validation rules

1. Run lint only on changed files.
2. Run the project build.
3. Run related existing tests.
4. Do not run every test unnecessarily when only a specific screen is affected.
5. Ask before running e2e tests that create, update or delete data in a shared backend.
6. Do not claim a test passed if it was not executed.
7. If a command cannot run because of missing dependencies, credentials or configuration, report the exact reason.

### When a check or test fails

1. Read the actual error and stack trace.
2. Compare it against the Phase 1 baseline.
3. Classify it:
   - **Pre-existing:** Failed the same way before the change.
   - **Introduced:** Passed before but fails after the change.
   - **Unclear or flaky:** Re-run once and report the result.
4. Fix introduced failures only within the approved files and scope.
5. If another file or shared change is needed, stop and ask for approval.
6. Never delete or skip tests, loosen assertions, or add unnecessary waits/retries just to get a passing result.

---

## Phase 6: Final Report

After implementation and validation, provide this report.

### Summary

`<What was fixed and the confirmed root cause in one line>`

### Changed files

| File | Reason |
|---|---|
| | |

### Validation

| Check | Command | Before change | After change |
|---|---|---|---|
| Lint | | | |
| Build | | | |
| Related tests | | | |

Use PASS / FAIL / NOT RUN with the actual result.

Clearly identify pre-existing and introduced failures.

### Not verified / Follow-ups

- Mention manual checks the user still needs to perform.
- Mention pre-existing failures.
- Mention any untested functionality.
- Mention any limitations.

### Final rules

- Never commit or push.
- Leave all changes in the working tree for the user to review.
- Never claim successful validation without executing it.
- Preserve all existing functionality.
- Fix only what the user requested.
- Keep the implementation minimal and safe.