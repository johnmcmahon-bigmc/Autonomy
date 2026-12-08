# Settings — User Guide

Everything you need to know about running your Vee workspace: who's in it, how
they're grouped, what each role can do, and how to let your own systems talk
to Vee over the API.

This guide covers the four screens under **Settings**:

| Screen              | What it's for                                                   |
| ------------------- | --------------------------------------------------------------- |
| Members             | Everyone in your workspace. Invite, suspend, change their role. |
| Teams               | Sub-groups inside the workspace. Create, rename, delete, staff. |
| Roles & Permissions | The definitive matrix of what each role can do.                 |
| API                 | Create, view, and revoke API keys for programmatic access.      |

Open Settings from the gear icon in the left sidebar, then pick the
sub-section from the Settings sub-menu.

---

## 1. Members

**Who this is for:** Workspace Owners and Workspace Admins.

The Members page is the single source of truth for who has access to the
workspace. Every person listed here has a workspace-level role, which is
stronger than any team-level role (workspace roles are checked first when we
decide what you can do).

### The table

Each row is one person. The columns you see match Linear's style:

- **Member** — avatar, display name, email, "(you)" marker if it's you.
- **Workspace role** — Owner, Admin, Member, or Guest.
- **Teams** — which teams inside this workspace the person belongs to, and
  their role in each. Empty means the person exists at the workspace level
  but isn't in any team yet.
- **Status** — Active or Suspended. Suspended members keep their record but
  cannot sign in or act on anything.
- **Last active** — the last time they opened Vee. Helpful for deciding who
  to offboard.
- **⋯ menu** — the per-row actions (see below).

### Inviting someone

Click **Invite** (top-right). You need a workspace email and a workspace role.
If the person already has a Vee account under that email we add them to the
workspace immediately. If not, we log a pending invite and add them the
moment they sign up — no separate invite email is sent in this build.

### Row actions (⋯ menu)

- **Edit profile** — update their display name, username, or email. Helpful
  when someone changes their name or you typed it wrong on invite.
- **Change workspace role** — promote or demote between Owner, Admin, Member,
  Guest. See *Owner transfer* below for the Owner special case.
- **Manage team memberships** — add or remove them from any team in this
  workspace in one dialog, and set a default role they get in each.
- **Suspend** / **Unsuspend** — freeze or restore access. Suspended rows stay
  in the list so you can see who was removed and when.
- **Remove from workspace** — deletes every membership row they hold in this
  workspace. They lose access immediately. This is the hard eject.

### Owner transfer

There is **exactly one** primary Owner per workspace. Promoting someone else
to Owner automatically demotes the current Owner to Admin — we do this in a
single transaction so the workspace is never without an Owner.

You cannot remove the primary Owner directly. Transfer ownership first.

### Why Workspace Admins cannot see Billing

By design, Workspace Admins can manage members, teams, integrations, and
security — but **not** billing. Billing (payment method, plan changes,
deletion of the workspace) is reserved for the Owner. If you need Admins to
touch billing, promote one of them to Owner (which demotes you).

---

## 2. Teams

**Who this is for:** Workspace Owners, Workspace Admins, and Team Owners.

Teams are sub-groups inside a workspace. They group people for two reasons:

1. **Scoped admin.** A Team Owner can add, remove, and role-change members
   within *their* team without being a workspace-level admin.
2. **Asset ownership.** Portfolios and products can be anchored to a specific
   team so only its members see them by default.

### Picking a team

The tab strip at the top lists every team you belong to, with a small badge
showing your role in each. Click a tab to switch. When you belong to only one
team, the tab strip is hidden — just the single team's detail shows.

### The team header

- **Team name** (left).
- **Member count** and your role in this team.
- **New team** button — create another team in this workspace. You are added
  as that team's Owner automatically.
- **Rename** button — edit the name. Updates instantly; no refresh needed.
- **Delete** button — permanently delete the team. Disabled if it's the last
  team in the workspace (you can't run a workspace without one).
- **Invite to team** button — add someone. See *Inviting to a team* below.

### The member table

Same shape as the Members page, but scoped to this team. Columns: member,
team role, joined date, per-row ⋯ menu.

The ⋯ menu lets you:

- Set team role — Owner, Admin, Member, Guest — for this team only.
- Remove from team — drops them from this team. They keep their workspace
  access unless this was their only team.

### Inviting to a team

Click **Invite to team**, enter their email, pick a team role. Two things
happen implicitly:

- If the person doesn't yet have a workspace role, we give them `Member`
  automatically (team access implies workspace access).
- If they aren't on the platform at all, we log a pending invite — they'll
  be added to the team the instant they sign up.

### The "last Team Owner" guard

You cannot demote or remove the last remaining Team Owner. Promote another
owner first. This prevents a team from becoming unreachable.

---

## 3. Roles & Permissions

**Who this is for:** anyone curious about exactly what their role can do.
Read-only for now; editing custom roles is on the roadmap.

The page has two tabs:

### Role matrix

A table grouped by permission *category* (Administration, Billing, Settings,
Integrations, Agents, Gatekeeper, Training, Node tiers). Rows are
permissions, columns are the four workspace roles. A ✓ means the role has
that permission; a — means it doesn't.

Use this to answer questions like *"Can a Member approve Gatekeeper
reviews?"* in one glance.

### Catalogue

A flat, searchable list of every permission atom in the system. For each
atom you see its key (e.g. `agent:xflow:create`), category, description, and
the roles that hold it. Type anything into the search box to filter — by
key, description, or category.

### The four workspace roles at a glance

| Role   | Summary                                                               |
| ------ | --------------------------------------------------------------------- |
| Owner  | Full control, including billing and workspace deletion.               |
| Admin  | Manages settings, members, and integrations. **No billing.**          |
| Member | Standard operator — runs agents, connects integrations, trains.      |
| Guest  | Execute-only access to explicitly shared agents. No settings access. |

> Every permission check happens on the server. This UI is a readable mirror
> of the seed data, not the authority.

---

## 4. API

**Who this is for:** Workspace Owners and Workspace Admins who need
programmatic access.

API keys let your own scripts, scheduled jobs, or external services call
Vee without a browser session. Each key is scoped, rate-limited, and can be
revoked at any time.

### Creating a key

Click **Create key**. You'll be asked for:

- **Label** — a human-readable name so you recognise it later, e.g.
  `hubspot-enrichment-cron` or `warehouse-sync`. The label is free-form and
  only visible inside Vee.
- **Scopes** — tick what this key is allowed to do.
    - `api:read` — read-only access to workspace data.
    - `api:write` — read + write. Required for anything that changes state.
- **Expires** — pick an expiry window. Default is 90 days. Best practice is
  *as short as you can tolerate* — shorter keys are a smaller blast radius
  if one leaks.

### Copying the token (important)

Right after creation we show the full token **once**. Copy it now and store
it in your secret manager. We only keep a hash server-side, so if you lose
the token the only recovery is to revoke and create a new one.

### The two tables

- **Active keys** — everything that's usable right now. You see the label,
  the key prefix (last 4 shown only), scopes, creator, created date, expiry,
  and a ⋯ menu with **Revoke**.
- **Revoked & expired** — historical keys for audit. You can't re-activate a
  revoked key; create a new one instead.

### Using a key

Send it as a `Bearer` token in the `Authorization` header:

```http
Authorization: Bearer <your-token>
```

Every call is rate-limited per key. If you exceed the limit you'll get a
`429` with a `Retry-After` header — back off and retry.

### When to revoke

- Someone on your team left.
- The key was committed to a public repo (it happens).
- You're rotating as part of a scheduled hygiene pass.
- The scope was wrong and you want to issue a narrower one.

Revocation is immediate. The key stops working before the dialog closes.

---

## Troubleshooting

**"I don't see Billing in the sidebar."** You're a Workspace Admin, not an
Owner. That's by design (see *Roles & Permissions*). Ask your Owner to
promote you, which transfers ownership.

**"I created a team but the tabs didn't change."** The UI updates
optimistically the moment the server confirms. If you still don't see it,
your browser tab has lost its auth context — refresh once.

**"I invited someone but they can't sign in."** Check whether the email you
used matches the one they use with their SSO / Clerk account. Vee matches
on email exactly (lower-cased).

**"API calls are failing with 401."** The key may have expired, been
revoked, or you're missing the `Bearer ` prefix in the Authorization
header. Check the key's row in the API page for its current state.
