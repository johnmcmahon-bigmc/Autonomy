# ICP Fit Engine — PRD suite

A nine-phase roadmap that turns the [ICP Fit Engine UI shell shipped in PR #591](https://github.com/john-veehq/vee-gtm-genius/pull/591) into a working product. Each PRD is one PR.

| # | PRD | Title | Depends on |
|---|---|---|---|
| 0 | [icp-fit-engine-0-wizard-consistency.md](icp-fit-engine-0-wizard-consistency.md) | Wizard UX & CRM consolidation | — |
| 1 | [icp-fit-engine-1-persistence.md](icp-fit-engine-1-persistence.md) | Persistence foundation | — |
| 2 | [icp-fit-engine-2-real-create.md](icp-fit-engine-2-real-create.md) | Real Create wizard | 0, 1 |
| 3 | [icp-fit-engine-3-generation-agent.md](icp-fit-engine-3-generation-agent.md) | ICP Generation Agent | 1, 2 |
| 4 | [icp-fit-engine-4-evidence-explorer.md](icp-fit-engine-4-evidence-explorer.md) | Evidence Explorer interactivity | 1, 3 |
| 5 | [icp-fit-engine-5-scoring-accounts.md](icp-fit-engine-5-scoring-accounts.md) | Real scoring & matched accounts | 1, 3 |
| 6 | [icp-fit-engine-6-agent-activation.md](icp-fit-engine-6-agent-activation.md) | Powered-agent wiring to Star Registry | 1, 3 |
| 7 | [icp-fit-engine-7-next-actions.md](icp-fit-engine-7-next-actions.md) | Next Actions wired to real triggers | 1, 3, 4, 5, 6 |
| 8 | [icp-fit-engine-8-refinement-delta.md](icp-fit-engine-8-refinement-delta.md) | ICP Refinement Analyst & delta apply | 1, 3, 5 |

**House style**: each PRD follows the pattern set by [`horizons-automation.md`](horizons-automation.md): Context → Goals → Non-goals → Product decisions → User flow → Detailed requirements → Acceptance criteria → Verification.

**Mocked state today**: every screen reads [`src/data/icpFitEngineMock.ts`](../../src/data/icpFitEngineMock.ts). PRD 1 deletes it.

**Cross-cutting concerns** (called out in each PRD that touches them):

- **Telemetry** — every agent run, field edit, CRM push logs to the telemetry table.
- **Permissions** — editing ICP fields gated by `icp:edit`; viewing is the default.
- **Variants** — schema supports `parent_icp_id` from PRD 1.
- **Empty states** — every page renders cleanly with no ICP.
