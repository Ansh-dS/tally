---
name: review
description: >-
  Reviews a git diff or marked branch data flow against subjective code quality
  principles (simplicity, goal-based naming, >15-line function formatting,
  scope/plan adherence, and repo conventions). Use when reviewing changes before
  committing or opening a PR. Do not use for initial architecture planning or
  writing new features from scratch.
---
# Code Review Checklist (Phase C)

Review the provided `git diff` (or the selected/marked data flow) strictly against the 5 checks below. Output only concrete violations with file paths and line references—do not praise or rewrite code unless a check fails.

## Inputs
- If the user pasted a `git diff`, quoted a data flow (`Ctrl + L`), or attached a file, review that scope.
- Otherwise, inspect the current gbranch's changes against the base branch using `git diff` before reviewing.

## Review Checks
1. **Simplicity:** Is any logic overly clever, deeply chained, or harder to read than necessary on the first pass?
2. **Naming:** Check whether new names clearly say what the function or variable actually does in simple English, without hiding important details. Flag vague names like `data`, `temp`, `handler`, `stream`, or `buildAuthHeaders` when a more specific name explains the job better (like `AddingClerkTokenToHeader`). Do not suggest replacing a clear, specific name with a shorter or more generic one just to match other names in the file. Only suggest casing or wording changes (for example, `addClerkTokenToHeader`) if they keep the exact same specific meaning.
3. **Long Functions & Refactoring:** For any function over 15 lines, check that it is either split into small, clear helper functions or separated by single blank lines between logical blocks with short, plain-English step comments (no unnecessary technical jargon). If a function mixes multiple jobs or would read as a clearer step-by-step flow if divided, recommend the exact parts to extract and suggest specific, plain-English helper names for each. Only leave a long function as-is if keeping it together is clearly easier to follow than splitting it.
4. **Scope & Plan:** Did the code introduce any unrequested feature, speculative abstraction, extra dependency, or dead code?
5. **Conventions:** Check whether the code structure and patterns fit the rest of the project (for example, folder layout, helper structure, and framework style). Do not flag function or variable names here—clarity and specific meaning always come first.

## Output Format
- List only concrete violations as:
  - **`path/to/file:line` — [Check Name]:** Short, plain-English explanation of the violation and the minimal fix. (Use `Simplicity`, `Naming`, `Long Functions & Comments`, `Scope & Plan`, or `Conventions`.)
- If all 5 checks pass with zero violations, state: `No violations found.`