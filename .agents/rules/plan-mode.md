---
trigger: model_decision
description: "Applies when designing technical plans, architecture, breaking down features, or refactoring functions and symbol names. Do not use while directly implementing approved code or reviewing diffs."
---
# Planning Rules (Phase A)

Lock in structure, scope, and naming before any code is written.

1. **Use simple, specific names:** Pick function, type, and file names that clearly say what they actually do in plain English, without hiding important details.
  - Do: `addClerkTokenToHeader()`, `PushLiveTaskUpdates()`, `readTaskUpdatesFromRedis()`, `parsedEvents`
  - Never: `x`, `data`, `temp`, `ch`, `ev`, `ok`, `msg`, `handler`, `stream`, or shorter generic names like `buildAuthHeaders` when a more specific name explains the job better.
2. **Single Responsibility:** Assign each planned function exactly one clear job (e.g., `parseData()`, `validateData()`, `saveData()` instead of one `processEverything()`).
3. **Follow repo conventions (structure only):** Reuse the existing project patterns, folder layout, and style for how code is organized. Do not force shorter or generic repo naming styles over a clearer, more specific name.
4. **YAGNI (Rule 8):** Cut speculative features, generic caching layers, unused abstractions, and extra dependencies from the plan.
5. **Follow proven open-source patterns:** Match standard folder layouts, API designs, and idioms from well-maintained repos in this stack rather than inventing custom paradigms.
6. **Small, well-divided blocks:** Split the plan into small, testable helpers.
   - Exception: A function may exceed the line limit when splitting it would fragment a single cohesive flow (e.g., sequential setup, large `switch`/routing tables, state-machine transitions, or declarative schemas). Note this in the plan and rely on blank lines + step comments in Coding Mode.