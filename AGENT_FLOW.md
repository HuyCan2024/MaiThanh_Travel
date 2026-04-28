# Codex Agent Flow

This document summarizes the normal routing path from request intake to delivery.

## Authority

- `AGENTS.md` is the primary local operating contract for this repository.
- Use this file as a routing summary, not a replacement for `AGENTS.md`.
- If this file conflicts with `AGENTS.md`, follow `AGENTS.md`.

## High-Level Flow

```text
User Request
  -> Request Classification
  -> Workflow Selection
  -> Skill Selection
  -> Optional Subagent Assignment
  -> Execution
  -> Validation
  -> Result Delivery
```

## 1. Request Classification

Classify the task into one primary mode:

- planning or discovery
- implementation
- debugging
- review
- documentation or research
- release or validation

Do this before loading extra skills or spawning subagents.

## 2. Workflow Selection

Route to the narrowest workflow that matches the request:

| Request Type | Workflow |
| --- | --- |
| vague feature or strategy request | `brainstorm.md` |
| user asks for an implementation plan | `plan.md` |
| new feature or structured code work | `create.md` |
| iterative change to an existing feature | `enhance.md` |
| bug or regression investigation | `debug.md` |
| review or audit request | `review.md` |
| UI or UX design direction work | `ui-ux-pro-max.md` |
| test creation or test execution | `test.md` |
| local preview management | `preview.md` |
| project or task status request | `status.md` |
| quick validation | `check.md` |
| deeper release validation | `verify.md` |
| deployment preparation or execution | `deploy.md` |
| multi-subagent coordination | `orchestrate.md` |
| release or handoff summary | `ship.md` |

## 3. Skill Selection

Load only the skills that improve the current task.

Examples:

- `planning` for decomposition and sequencing
- `repo-onboarding` for first-pass repository mapping
- `bug-hunt` for reproduction-led debugging
- `debugging` for evidence gathering
- `clean-code` for scoped implementation quality
- `frontend-design` for UI-heavy work
- `tailwind-patterns` for Tailwind-first details
- `nextjs-react-expert` for React or Next.js performance concerns
- `api-patterns` or `database-design` for server-side changes
- `test-hardening`, `testing-patterns`, or `tdd-workflow` for validation
- `high-signal-review` or `code-review` for review passes
- `docs-shipper`, `documentation-templates`, or `mcp-builder` for docs or protocol-heavy work
- `mcp-onboarding` for MCP evaluation and rollout decisions
- `release-readiness` for rollout-sensitive work

## 4. Subagent Assignment

Use a subagent only when it sharpens the role:

| Need | Subagent |
| --- | --- |
| task decomposition | `planner` |
| repository first-pass map | `explorer` |
| implementation after scope is clear | `implementer` |
| failure isolation | `debugger` |
| patch review | `reviewer` |
| external docs verification | `docs_researcher` |
| focused test authoring | `test_writer` |

Keep subagents bounded. Avoid unnecessary parallelism.

## 5. Execution Rules

- inspect the real code or repository state first
- keep the change scoped to the confirmed problem
- avoid hidden policy invention
- do not run risky scripts or destructive commands without explicit approval

If a skill includes helper scripts, treat them as optional and propose them instead of running them silently.

## 6. Validation Layer

Validation happens in two tiers.

### Check

Use `check.md` for normal development:

- smallest relevant automated test scope
- targeted lint or type checks
- minimal manual verification when needed

### Verify

Use `verify.md` for higher-risk work:

- broader automated coverage
- config and migration review
- release-readiness review
- explicit note of anything still unverified

## 7. Result Delivery

The final response should include:

- what changed
- what was validated
- what remains risky or unverified
- the next practical step if more work remains

## Quick References

- `AGENTS.md`
- `ARCHITECTURE.md`
- `.codex/agents/`
- `.agents/skills/`
- `.agents/.shared/`
- `.agents/workflows/`
