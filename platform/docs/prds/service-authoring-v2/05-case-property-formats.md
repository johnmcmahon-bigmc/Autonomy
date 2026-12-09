# PRD 05 — Case property Email and Phone formats

## Problem

Case property definitions need first-class data types for common contact values. Treating email and phone as generic text weakens authoring, resident/staff input controls and downstream validation.

## New property types

### Email

Authoring:
- property type `email`;
- optional custom regex/pattern in addition to built-in email validation;
- optional custom validation message.

Runtime:
- render an email-appropriate input;
- trim surrounding whitespace;
- enforce a sensible email format client-side and server-side;
- enforce configured custom pattern where present;
- preserve the entered address without destructive case normalisation.

Schema projection should identify the format as email where JSON Schema is used.

### Phone

Authoring:
- property type `phone`;
- optional default region/country where supported;
- optional custom pattern;
- optional custom validation message.

Runtime:
- render a telephone input;
- validate a plausible phone value;
- enforce configured custom pattern;
- store the user-entered display value and, where a normalisation utility is available, expose a normalised value for downstream systems.

Do not silently invent a country code where one cannot be determined safely.

## General pattern enforcement

Any case property that declares a `pattern` must have that constraint enforced, not merely documented.

Validation must be consistent across:
- Case Type authoring preview;
- case creation/update UI;
- Autonomy case write API/edge function;
- Procedure-created cases.

A malformed value must fail with a field-specific error rather than be silently persisted.

## Backward compatibility

Existing text fields remain text. No automatic migration of customer case schemas occurs.

Existing cases are not rewritten.

## Acceptance criteria

- Email and Phone appear as selectable Case property types.
- Invalid email and phone values cannot be persisted through UI or connector writes.
- Custom patterns are enforced for those types when configured.
- Existing Case Types and historical Case records remain valid.