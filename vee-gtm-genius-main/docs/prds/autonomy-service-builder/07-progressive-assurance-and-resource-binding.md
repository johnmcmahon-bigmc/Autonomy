# PRD 07: Progressive Assurance and Resource Binding

**Status:** Proposed  
**Product area:** Identity, runtime access and Resident Experience  
**Primary users:** Resident, service designer, security administrator, data owner  
**Primary outcome:** The runtime asks for only the additional proof needed for the specific data or action the resident is trying to access.

## 1. Problem

A single linear authentication level is insufficient for cross-service public-sector journeys.

A resident may establish strong identity to access a benefits claim using National Insurance number, date of birth and claim reference. That does not prove they are entitled to access a rent account, council tax account, housing case or another person's property record.

The platform must distinguish:

- who the person is;
- which contact channels they control;
- their relationship to a service domain;
- which specific resource is bound to the session;
- whether a particular action requires additional confirmation.

## 2. Product principle

> Identity assurance proves who the person is. Resource assurance proves which account, claim, property, case or record they are entitled to use.

## 3. Assurance dimensions

### 3.1 Identity assurance

Confidence that the person is who they claim to be.

Suggested levels:

- `I0 anonymous`;
- `I1 contextual identity`;
- `I2 matched person`;
- `I3 verified person`;
- `I4 strongly verified identity`.

These replace the misleading interpretation that one global A4 level grants universal access.

### 3.2 Contact assurance

Proof of control over a trusted communication channel.

Examples:

- email one-time code;
- SMS one-time code;
- authenticated council-account session.

### 3.3 Service relationship

A verified relationship to a service domain.

Examples:

- housing tenant;
- benefits claimant;
- council tax liable person;
- planning applicant;
- social-care representative.

### 3.4 Resource binding

A verified entitlement to a specific record or resource.

Examples:

- property UPRN;
- rent account;
- benefits claim;
- repair reference;
- case reference;
- licence application;
- payment account.

### 3.5 Action assurance

Additional proof or confirmation required for a consequential action.

Examples:

- payment confirmation;
- changing bank details;
- changing a trusted contact method;
- submitting a statutory declaration;
- delegating authority.

## 4. Session assurance model

A session stores a set of scoped claims:

```ts
interface SessionAssuranceState {
  identity: AssuranceClaim[];
  contacts: AssuranceClaim[];
  relationships: AssuranceClaim[];
  resourceBindings: ResourceBindingClaim[];
  actionConfirmations: AssuranceClaim[];
  issuedAt: string;
  expiresAt?: string;
}
```

A claim includes:

- claim type;
- scope;
- subject or resource ID;
- method;
- strength;
- issued and expiry time;
- issuer;
- evidence reference;
- revocation state.

## 5. Capability access requirements

Each capability may require:

- minimum identity level;
- one or more service relationships;
- one or more resource bindings;
- verified contact;
- recent authentication;
- action confirmation;
- staff role or assisted route.

Example:

```text
rent_account.read_balance

Requires:
- identity >= I3 verified person
- relationship: housing tenant or authorised representative
- binding: rent_account:<specific account>

Accepted binding methods:
- authenticated housing account
- rent account reference plus matching resident detail
- staff-assisted verification
```

## 6. Authentication and proof method catalogue

Administrators configure supported methods with versioned contracts.

Initial methods:

- address and postcode;
- UPRN selection or confirmation;
- rent account reference;
- benefits claim reference;
- repair or case reference;
- date of birth;
- partial personal detail;
- email OTP;
- SMS OTP;
- council account;
- GOV.UK One Login;
- Yoti or other approved identity provider;
- staff-assisted verification.

Each method defines:

- claims it can issue;
- assurance strength;
- permitted service areas;
- data requirements;
- retry and lockout rules;
- accessibility alternatives;
- expiry;
- privacy copy;
- connector or provider dependency.

## 7. Progressive runtime behaviour

The Resident Experience does not hard-code one authentication form at the start.

Before a protected capability or field is used, the runtime:

1. resolves the effective access policy;
2. compares required claims with current session claims;
3. reuses valid existing claims;
4. identifies only the missing claim or binding;
5. selects an allowed proof method;
6. presents the shortest safe step-up;
7. records the new scoped claim;
8. retries the protected operation.

## 8. Cross-service example

### Benefits to housing

Current session:

```text
Identity: I4 strongly verified
Relationship: benefits claimant
Binding: benefits claim CLM-48291
Housing relationship: not established
Rent account binding: not established
```

Resident asks for rent balance.

Runtime result:

- identity requirement satisfied;
- housing relationship missing;
- rent-account binding missing;
- ask for the permitted housing proof, such as rent account reference;
- do not repeat full identity verification;
- do not treat benefits claim binding as housing entitlement.

After success:

```text
Identity: I4 strongly verified
Benefits claim CLM-48291: bound
Rent account RA-104829: bound
```

## 9. Low-friction service example

Reporting damp and mould may require only:

- address or UPRN context;
- confirmation that the report concerns that property;
- no full identity unless the journey later retrieves sensitive tenancy or repair data.

The procedure can create a report without imposing unnecessary login friction.

## 10. Configuration hierarchy

Administrators set requirements at:

- organisation;
- service area;
- dataset;
- capability;
- field;
- action.

Procedure authors may strengthen the requirement for their procedure, but cannot reduce the effective minimum.

## 11. Resident Experience components

The runtime must support typed assurance actions:

- secure address lookup;
- resource reference entry;
- account or claim match;
- OTP challenge;
- external identity redirect;
- confirmation of matched resource;
- representative authority capture;
- staff-assisted hand-off.

Sensitive proof values are not echoed into the transcript in full.

## 12. Fallbacks

Every requirement specifies allowed fallback behaviour:

- try another method;
- continue with a lower-data route;
- create a staff-assisted task;
- submit a report without exposing protected data;
- deny the protected action;
- signpost to another channel.

Failure to bind a rent account must not necessarily prevent a damp and mould report. It should prevent retrieval of protected rent information.

## 13. Security requirements

- Claims are scoped and cannot be used outside their authorised service or resource context.
- Binding tokens use non-guessable internal identifiers.
- Proof attempts are rate-limited.
- Raw secret proof values are minimised and protected.
- Claims expire according to risk and provider rules.
- Revocation can invalidate future capability use.
- Step-up and failure events are audited.
- Resident-visible error copy does not reveal whether an unrelated account exists.

## 14. Service designer experience

For each resident-facing capability, show:

```text
Minimum access
Verified person + rent account binding

Current supported methods
Rent account reference
Council account
Staff-assisted verification
```

The generated journey should preview where step-up may occur, but the exact prompt is resolved dynamically at runtime based on existing claims.

## 15. Acceptance criteria

1. Identity assurance and resource binding are represented separately.
2. A strong benefits identity session does not grant rent-account access.
3. Existing valid identity proof is reused across services where permitted.
4. The runtime asks only for missing scoped proof.
5. Damp and mould reporting can remain low-friction when protected data is not needed.
6. Capability policies define accepted methods and fallbacks.
7. Procedure authors cannot weaken centrally governed requirements.
8. Sensitive proof values are not exposed in transcripts or Canvas configuration.
9. Cross-service claim reuse and non-reuse are covered by automated tests.
10. Runtime audit shows which claims and policy versions authorised each protected action.
