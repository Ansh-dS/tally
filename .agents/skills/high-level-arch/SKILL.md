---
name: arch-excalidraw
description: >-
  Maps the high-level architecture of a feature as a visual, low-text Excalidraw
  flowchart (`type: "excalidraw/clipboard"`) using short node labels, decision
  diamonds, color-coded roles, dashed retry/fallback loops, and concrete service
  names (API Gateway, Redis, PostgreSQL, queues, webhooks, channels). Omits code,
  function names, and internal syntax. Do not use for low-level code flows,
  editing files, or code reviews.
---
# High-Level Feature Architecture → Excalidraw Clipboard JSON

Given a feature name or description, generate a **single copy-pasteable `excalidraw/clipboard` JSON block** that explains the entire flow at a glance—short text, clear branching, real service names, and zero walls of bullets.

## Core Architecture Rules (Internal Separation)
Keep these 4 responsibilities in separate nodes (do **not** use generic labels like `"User Trigger (Client)"` or `"Asynchronous Bridge"` as titles):
1. **Entry / Client action** (e.g., `User submits task`, `Drag field on canvas`)
2. **Routing / Boundary** (e.g., `API Gateway`, `Autosave endpoint`, `Webhook receiver`)
3. **Async / Background work** (e.g., `BullMQ / Asynq queue`, `Go worker`) — never mix async worker steps into sync request nodes.
4. **Storage / Persistence** (e.g., `Redis (draft cache)`, `PostgreSQL (reads/writes)`)

## Visual & Writing Rules (Best of Both Worlds)
- **No bullet walls:** Keep every box to **1 short phrase (2–8 words)**, plus an optional tiny constraint in parentheses (e.g., `(10-min lock)`, `(debounced)`). Only use bullets if a single node genuinely needs 2 tiny sub-facts.
- **Keep real service & boundary names:** Always emit concrete names like **API Gateway**, **Redis**, **PostgreSQL**, **BullMQ**, **Asynq**, **Clerk**, **E2B**, **webhooks**, **SSE / BroadcastChannel**, and **endpoints**. Never replace them with vague terms like *"fast cache"* or *"primary database"*.
- **Omit code:** Do not include code snippets, syntax, file paths, function names, or variable names.
- **Use diamonds for decisions:** Turn every important check, guard, or branch (auth check, cache hit, lock free?, retryable?) into a **`diamond`** shape with short outgoing arrow labels (`yes`, `no`, `if confidence < 0.3`).
- **Action labels on arrows:** Label boundary crossings with short plain-English actions (e.g., `webhook, lands at T1`, `pushes save job`, `saves final layout`).
- **Solid vs. dashed arrows:**
  - `strokeStyle: "solid"` for the normal forward flow.
  - `strokeStyle: "dashed"` (red `#c92a2a`) for retries, timeouts, fallbacks, and expiration loops.
- **Optional trade-off note:** Add a one-line bottom note **only** when the architecture has a real trade-off or non-obvious split of responsibility worth calling out. Otherwise, leave it out—never add generic filler or slogans just to fill space.

## Color & Shape Mapping
- **Rectangle — Entry / Core Service:** `backgroundColor: "#a5d8ff"`, `strokeColor: "#1971c2"` (blue)
- **Rectangle — Gate / Routing / Queue / Transform:** `backgroundColor: "#d0bfff"`, `strokeColor: "#6741d9"` (purple)
- **Diamond — Decision / Check:** `type: "diamond"`, `backgroundColor: "#ffec99"`, `strokeColor: "#f08c00"` (yellow)
- **Rectangle — Success / Final State / DB Reads:** `backgroundColor: "#b2f2bb"`, `strokeColor: "#2f9e44"` (green)
- **Rectangle — Rejection / Error / Fallback:** `backgroundColor: "#ffc9c9"`, `strokeColor: "#e03131"` (red)
- **Rectangle — Duplicate Ignore / Neutral Side Path:** `backgroundColor: "#ffd8a8"`, `strokeColor: "#e8590c"` (orange)
- *(If the user pastes onto a dark-mode canvas and prefers muted fills, keep the exact same hue roles with soft strokes.)*

## Excalidraw Clipboard JSON Format Rules
Output **only valid JSON** inside a single ` ```json ` code block:

```json
{
  "type": "excalidraw/clipboard",
  "elements": [ ... ],
  "files": {}
}