---
name: dataflow-excalidraw
description: >-
  Traces the low-level internal execution flow of a feature, file, or function
  and outputs valid Excalidraw clipboard JSON (`type: "excalidraw/clipboard"`)
  with step-by-step boxes, bound text, and labeled connecting arrows. Use when
  the user wants a copy-pasteable Excalidraw data-flow diagram. Do not use for
  editing source code, writing plans, or running code reviews.
---
# Low-Level Data Flow → Excalidraw Clipboard JSON
 
Given a feature name, file name, or function from the project, perform a deep dive into its internal flow (sub-functions, utilities, variables, and key conditionals) and output a **single copy-pasteable `excalidraw/clipboard` JSON block**.

## Step 1: Analyze the Flow (Content Rules)
1. **Title:** Start with a simple, plain-English title box explaining what the entire pipeline does as a whole.
2. **Start from the User Trigger:** Begin Box 1 with what the user does to kick off the flow (e.g., submits a task, initiates drag), then follow Box 2, Box 3, etc. (e.g., writes to tables, opens live stream, pushes job to Redis, worker runs agent).
3. **Inside Each Box:**
   - **Heading:** State what this block is trying to achieve in simple, straightforward English.
   - **Bullet points:** Explain how we implement it by breaking it into high-level logical steps—no raw syntax, just the main steps and important edge cases.
   - **Function names:** Use short names only when helpful (e.g., `sendUpdate`, not `AgentLoop.sendUpdate`).
   - **Trade-offs:** If there is a major trade-off with a third-party service, add one short bullet at the end of that box.
4. **Arrows Between Boxes:**
   - Connect boxes with explicit arrow elements.
   - Add a short, plain-English arrow label explaining *why* execution moves from Box A to Box B (e.g., `"drag event triggered"`) only when it connects cleanly without hiding a missing step.

## Step 2: Generate Excalidraw Clipboard JSON (Format Rules)
Output **only valid JSON** inside a single ` ```json ` code block using this exact top-level structure:

```json
{
  "type": "excalidraw/clipboard",
  "elements": [ ... ],
  "files": {}
}