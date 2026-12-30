---
trigger: glob
globs: "*.ts, *.tsx, *.js, *.go, *.py"
description: "Applies only while writing or modifying source code files. Do not use for architecture planning or standalone diff reviews."
---
# Coding Rules (Phase B)

Before outputting code, silently verify every `Internal Check` below. If any check fails its target, refactor and re-check until it passes. Do not print the checklist in the response.

1. **Keep solutions simple:** Use straightforward control flow (e.g., standard `for` loop or `.filter()`). Never use clever one-liners, deeply nested `.reduce()`, deep abstractions, or premature optimization.
   - Internal Check: First-read clarity? **(Target: Yes)** | Clever one-liners or premature optimization? **(Target: No)**
2. **Write plain-English step comments for long functions (>15 lines):** Extract complex conditions into clearly named variables (e.g., `const isEligibleForDiscount = userAge > 65 && hasMembership;`). For any function over 15 lines, add one blank line between logical blocks and write a short, plain-English step comment above each block—avoid technical jargon unless naming a specific tool or variable (e.g., `// 1. Add the Clerk token to the header`, `// 2. Save the task to Redis`).
  - Internal Check: Are functions >15 lines split by blank lines with plain-English step comments? **(Target: Yes)**
3. **Readability over cleverness:** Always use explicit `if/else` or `switch` blocks. Never chain nested ternary operators (`a ? b : c ? d : e`).
   - Internal Check: Explicit branches with no nested ternaries? **(Target: Yes)**
4. **Explicit types and errors:** Define strict interfaces/types and validate inputs. Never use `any`, untyped maps, silent failures, or empty `catch (e) {}` blocks. Fail with descriptive error messages.
   - Internal Check: Strictly typed inputs/outputs? **(Target: Yes)** | All errors explicitly handled with descriptive messages? **(Target: Yes)**
5. **Strictly adhere to the approved plan:** Implement exactly `'X'` in `'Y'` structure as requested. Never guess future needs, hallucinate features, or add unrequested wrappers, taxes, discounts, or formatting.
   - Internal Check: Only the approved plan implemented with zero unrequested additions? **(Target: Yes)**
6. - **Use simple, specific names:** Name every new variable and helper after what it actually does or holds in plain English. Do not shorten a clear, specific name into a vague one just to match nearby names (keep `addClerkTokenToHeader`, not `buildAuthHeaders`).
  - Internal Check: Does every new name clearly explain its exact job in plain English? **(Target: Yes)**