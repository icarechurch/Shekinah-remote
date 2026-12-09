# Cue Feedback Toast Placement Implementation Plan

> **For agentic workers:** Use inline execution for this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep cue feedback visible below the remote dashboard header without blocking transport controls.

**Architecture:** Keep the existing shared `Toast` component and its state, content, accessibility semantics, and timeout. Change only its placement and hit testing in the remote stylesheet, anchoring it to the dashboard below the 72px header.

**Tech Stack:** React 19, TypeScript, CSS, Vite.

## Global Constraints

- Preserve the existing cue command messages and 2.8-second timeout.
- Keep the toast's `role="status"` and `aria-live="polite"` announcement.
- Set `pointer-events: none` so the toast cannot intercept control taps.
- Preserve the pre-existing modification in `src/routeTree.gen.ts`.
- Run `npm run typecheck` and `npm run build` after the stylesheet edit.

---

### Task 1: Reposition the remote cue feedback toast

**Files:**
- Modify: `src/styles/remote.css` at `.toast`

**Interfaces:**
- Consumes: the existing `.dashboard` positioned container and `.mobile-status` header.
- Produces: a top-anchored toast starting 8px below the 72px header, with taps passing through it.

- [x] **Step 1: Move the toast into the dashboard's top area**

In `.toast`, replace `position: fixed` and `bottom: 78px` with `position: absolute` and `top: 80px`. Keep the existing `left: 50%`, width, transform, and visual styles.

- [x] **Step 2: Make the toast pass pointer input through to controls**

Add this declaration to `.toast`:

```css
pointer-events: none;
```

- [x] **Step 3: Run the project typecheck**

Run: `npm run typecheck`

Expected: exit code 0.

- [x] **Step 4: Run the production build**

Run: `npm run build`

Expected: exit code 0 and a completed Vite production build.

- [x] **Step 5: Review the final diff**

Run: `git diff -- src/styles/remote.css; git status --short`

Expected: only the toast positioning and pointer-event behavior changed in the stylesheet; the unrelated generated route edit remains untouched.
