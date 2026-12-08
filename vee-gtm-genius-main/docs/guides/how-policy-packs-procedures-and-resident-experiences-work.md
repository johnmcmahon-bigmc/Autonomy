# How policy packs, procedures and resident experiences work

## The ten-year-old explanation

Imagine a council service is a robot helper in a library.

- **Knowledge sources are the books.** They contain the law, council policy and instructions.
- **A policy pack is the robot's approved rulebook.** A responsible person chooses which books count and writes down important rules such as “always check for immediate danger first”.
- **The compiled decision model is the rulebook translated into questions the computer can answer.** For example: `hazard.route` can result in emergency, human review or routine.
- **A procedure is the route map.** It says what happens first, what information to collect, which rule to check, which system to read or update, and when a person must help.
- **A Policy Gate is a checkpoint on the route map.** It asks one named question from the published rulebook, such as `hazard.route`.
- **The resident experience is the friendly conversation.** It controls the words residents see, the questions they answer, the choices available and the confirmation at the end.
- **A case is the lasting record.** The conversation may finish, but the case remains for officers, repairs, evidence and deadlines.
- **XFlow is the flight recorder.** It shows which steps ran, which policy version was used and where a human made a decision.

The important idea is that no single part does everything:

```text
Sources + approved controls
          ↓
Published policy pack and decision model
          ↓
Procedure uses Policy Gates and connector actions
          ↓
Resident experience gathers the required facts
          ↓
Execution creates or updates a durable case
          ↓
Cases and XFlow show what happened
```

## Why publishing matters

A draft policy pack is safe to edit, but a live procedure must not rely on rules that are still changing. Publishing does three things together:

1. compiles the sources and approved controls;
2. validates that each operational rule has provenance and no unresolved blocking problem;
3. activates an immutable policy-pack/model pair for new procedure executions.

An execution is pinned to the policy and procedure versions that existed when it began. Publishing a later version changes new work, not history.

## Camden Damp and Mould setup

1. In **Housing → Train → Sources**, ensure the Camden and statutory sources are indexed.
2. In **Train → Policies**, select an editable Camden Damp and Mould pack.
3. Add approved controls with target decisions such as:
   - `hazard.immediate_danger`
   - `hazard.route`
   - `hazard.review_required`
   - `resident.communication`
4. Publish the pack. This invokes `compile-policy-model`, validates the result, then activates it through `publish-policy-pack`.
5. In **Procedures → Damp & Mould Report → Resident experience**, edit or create the resident contract and publish it.
6. In **Open canvas**, open the Policy Gate and select a target decision from the published model.
7. Connect the Gate to the emergency, human-review and routine branches.
8. Run a new resident session, then inspect the resulting Case and XFlow execution.

## Troubleshooting order

- A 404 for `compile-policy-model` means the Edge Function is not deployed.
- A 409 from `publish-policy-pack` usually contains a governance or compiler error; read the returned error before changing data.
- No Policy Gate decisions means there is no active compiled model or no approved control has a target decision.
- Resident Experience should still open when no contract exists; publishing the editor creates version 1.
- Existing browser sessions do not switch contract or policy versions midway through a journey; start a new session after publishing.
