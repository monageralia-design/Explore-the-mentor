# Halo Mentor implementation plan

## Product experience
- Replace the starter screen with a polished English app for non-technical experts, using the requested dark interface, warm accent, and tagline.
- Add public landing and About pages, email-only sign-in, a private project dashboard, and a project workspace with Describe, Judge, Export, and Arena tabs.
- Use Lovable Cloud for accounts and durable, user-owned project, prompt, answer-pair, and Arena-result data. Do not create profile records.
- Keep the sample Angolan Portuguese tutor project available through a one-click load action.

## Core workflows
- Describe projects with behavior, audience, language, rules, and a default 300-pair goal; create, edit, and delete prompts, including a held-out split.
- Generate 20 project-language prompts per request and generate answer pairs with randomized presentation order. Show progress and recoverable errors.
- Judge one pair at a time with keyboard controls, optional edits, streak/goal progress, and the requested milestone celebrations.
- Export judged training pairs as SMPO/DPO and KTO JSONL, show real dataset statistics, and generate a configurable Halo YAML file and launch command.
- Compare the base and trained endpoints using only held-out prompts, keep endpoint keys in browser memory, save real anonymous votes/results, and explain pasted training metrics without inventing numbers.

## Technical approach
- Implement account-protected data operations with authenticated server functions and row-level access rules; use the SDK-backed Lovable AI call only on the server.
- Add a project migration through the Cloud migration tool with explicit grants and row-level policies for every public table.
- Keep endpoint comparisons in the browser so user-provided endpoint keys are sent only to their chosen URLs and never persisted.
- Add focused tests for concrete export formats, goal defaults, prompt counts, and held-out exclusion, then verify the main screens and workflows.
- Set unique page metadata for each public and application route, and leave the generated route tree untouched.