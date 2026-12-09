# Twilio Integration — User Guide

SMS and WhatsApp messaging for agentic alerts and delivery.

---

## Table of Contents

1. [Connecting Twilio](#1-connecting-twilio)
2. [Phone Number Management](#2-phone-number-management)
3. [Sending Messages (Outbound)](#3-sending-messages-outbound)
4. [Receiving Messages (Inbound Triggers)](#4-receiving-messages-inbound-triggers)
5. [Agent Subscriptions](#5-agent-subscriptions)
6. [Message Log](#6-message-log)
7. [Canvas Nodes](#7-canvas-nodes)
8. [Webhook Configuration](#8-webhook-configuration)
9. [Security — Signature Verification](#9-security--signature-verification)
10. [Delivery Status Tracking](#10-delivery-status-tracking)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Connecting Twilio

Navigate to **Integrations > Twilio** from the sidebar.

### What you need

| Credential | Where to find it | Format |
|---|---|---|
| Account SID | [console.twilio.com](https://console.twilio.com) | Starts with `AC` |
| Auth Token | Same page, under "Auth Token" | 32-character hex string |
| From Number | Phone Numbers section in Twilio Console | E.164 format, e.g. `+14155551234` |

### Steps

1. Paste your **Account SID** into the first field.
2. Paste your **Auth Token** — this is encrypted at rest using AES-GCM before storage.
3. Enter your **From Number** with country code. This is your primary Twilio phone number used as the sender for SMS and WhatsApp.
4. Click **Connect Twilio**.

Vee validates your credentials against the Twilio API before saving. If validation fails, double-check your SID and token.

### Updating credentials

If your Auth Token is regenerated in Twilio Console, you don't need to disconnect. Use the **Update Auth Token** section on the integration page:

1. Paste the new token.
2. Click **Update**.
3. Vee re-validates and replaces the stored (encrypted) token.

### Disconnecting

Click **Disconnect** on the connection card. This removes the integration record and all encrypted secrets.

---

## 2. Phone Number Management

Once connected, the **Phone Numbers** card appears on the Twilio integration page. This is where you manage all Twilio numbers associated with your account.

### Adding a number

1. Click **Add Number**.
2. Fill in the form:
   - **Phone Number** — E.164 format (e.g. `+14155551234`)
   - **Friendly Name** — a human-readable label (e.g. "Marketing Line")
   - **Purpose** — select from: General, Marketing, Support, Alerts, Transactional
   - **Capabilities** — check SMS and/or WhatsApp
3. Click **Add**.

The first number added is automatically set as the **default**.

### Managing numbers

Each number in the list shows:

- Phone number and friendly name
- Capability badges (SMS, WHATSAPP)
- Purpose badge
- Default indicator (gold star)

**Actions per number:**

| Action | How |
|---|---|
| Set as default | Click the star icon on a non-default number |
| Toggle active/inactive | Use the switch — inactive numbers won't send or receive |
| Remove | Click the trash icon |
| View subscriptions | Click the expand arrow to see subscribed agents |

### How the default number works

- When a STAR flow sends an SMS or WhatsApp message, the default number is used as the sender unless a specific number is selected in the delivery node.
- The webhook matches inbound messages by looking up the receiving number in this table.

---

## 3. Sending Messages (Outbound)

There are three ways to send messages through Twilio.

### A. From a STAR flow (automated)

Add an **SMS** or **WhatsApp** delivery node to your canvas. Configure:

1. **Send from** (dropdown) — appears when you have multiple numbers. Select which Twilio number to send from, or leave as "Default number".
2. **To** — enter a phone number with country code, or use a variable token like `{{trigger.phone_number}}` to dynamically resolve the recipient.
3. **Message body** — compose using the rich text editor. Supports variable tokens from upstream nodes.

When the STAR executes, Vee sends the message via the Twilio API and logs it to the message log.

**Character limits:**
- SMS: 1,600 characters
- WhatsApp: 4,096 characters

Messages exceeding the limit are truncated with `...[Truncated]`.

**WhatsApp formatting:** Markdown is automatically sanitised — `**bold**` becomes `*bold*` (WhatsApp format), headers are stripped, and link syntax `[text](url)` is reduced to just the text.

### B. From the integration page (ad-hoc)

Click **Send Message** next to the message log header. A dialog opens with:

1. **From** — dropdown of your active phone numbers (default pre-selected)
2. **To** — recipient phone number in E.164 format
3. **Channel** — toggle between SMS and WhatsApp
4. **Message** — textarea with live character counter
5. Click **Send**.

This is useful for one-off messages not tied to a STAR flow.

### C. Test messages from the canvas

When configuring an SMS or WhatsApp delivery node, click **Test** at the bottom of the modal. This sends a real message to the phone number in the "To" field using your connected Twilio integration.

---

## 4. Receiving Messages (Inbound Triggers)

Twilio can trigger STAR flows when an SMS or WhatsApp message arrives at your Twilio number.

### Setting up inbound triggers

#### Step 1: Configure the webhook in Twilio Console

Copy the **Inbound Webhook URL** displayed on the Twilio integration page (click **Copy**). Then:

1. Go to [Twilio Console](https://console.twilio.com) > Phone Numbers > Manage > Active Numbers.
2. Select your phone number.
3. Under **Messaging** > "A message comes in", set the webhook to your copied URL.
4. Set the method to **HTTP POST**.

#### Step 2: Create a STAR with a Twilio trigger

1. Open the **STAR Canvas**.
2. From the node library, drag the **Twilio Message** trigger node onto the canvas.
3. Configure the trigger:
   - **Channel filter** — "All (SMS + WhatsApp)", "SMS Only", or "WhatsApp Only"
   - **From number filter** (optional) — enter a specific sender number to only trigger for messages from that number. Leave blank to trigger on all inbound messages.

#### Step 3: Use trigger variables in downstream nodes

The following variables are available to all nodes downstream of the trigger:

| Variable | Type | Description |
|---|---|---|
| `{{trigger.from_number}}` | string | Sender's phone number |
| `{{trigger.to_number}}` | string | Your Twilio number that received the message |
| `{{trigger.body}}` | string | Message text content |
| `{{trigger.channel}}` | string | `sms` or `whatsapp` |
| `{{trigger.message_sid}}` | string | Twilio's unique message identifier |
| `{{trigger.timestamp}}` | iso_string | When the message was received |
| `{{trigger.media_urls}}` | array | Attached media URLs (images, documents) |

**Example flow:** Twilio Message trigger > Think node (analyse the message) > SMS delivery node (send a reply to `{{trigger.from_number}}`).

---

## 5. Agent Subscriptions

Agent subscriptions let you link specific phone numbers to specific STARs. This gives you fine-grained control over which agents respond to inbound messages on each number.

### How it works

- **Without subscriptions:** When an inbound message arrives, the webhook scans all enabled STARs with a Twilio event trigger and fires every match. This is the default behaviour.
- **With subscriptions:** The webhook only fires the STARs explicitly subscribed to the receiving phone number.

### Managing subscriptions

1. On the Twilio integration page, expand a phone number by clicking the arrow.
2. The **Subscribed Agents** panel appears.
3. Click **Subscribe** to add an agent:
   - Select a STAR from the dropdown (shows all enabled STARs)
   - Choose a channel filter: All, SMS, or WhatsApp
   - Click **Add**
4. Each subscription can be toggled on/off or removed.

### Use cases

- Route marketing SMS to one agent, support SMS to another — each on a different number.
- Have a WhatsApp-only agent that ignores SMS on the same number.
- Temporarily disable a subscription without deleting it.

---

## 6. Message Log

The **Message Log** card on the Twilio integration page shows all inbound and outbound messages.

### Features

- **Filter tabs:** All / Inbound / Outbound
- **Per message:** Direction icon, phone number, channel badge (SMS/WhatsApp), status badge, message body preview, timestamp
- **Pagination:** 25 messages per page, click "Load more" for older messages

### Status badges

| Status | Meaning | Colour |
|---|---|---|
| Received | Inbound message stored | Blue |
| Queued | Outbound message accepted by Twilio | Grey |
| Sent | Message left Twilio's servers | Amber |
| Delivered | Confirmed delivery to recipient | Green |
| Undelivered | Delivery attempted but failed | Red |
| Failed | Message could not be sent | Red |

The log refreshes after sending a message from the Send Message dialog.

---

## 7. Canvas Nodes

### Trigger node: Twilio Message

- **Category:** Triggers
- **Label:** "Twilio Message"
- **Description:** "Triggered when SMS or WhatsApp arrives"
- **Configuration:** Channel filter, optional from-number filter
- **Output variables:** from_number, to_number, body, channel, message_sid, timestamp, media_urls

### Delivery node: WhatsApp

- **Category:** Delivery
- **Label:** "WhatsApp"
- **Configuration:** From number (optional), To number, message body
- **Intent:** "Vee will send a WhatsApp message with [content] to [number] via Twilio."

### Delivery node: SMS

- **Category:** Delivery
- **Label:** "SMS"
- **Configuration:** From number (optional), To number, message body
- **Intent:** "Vee will send an SMS with [content] to [number] via Twilio."

### Trigger Config Modal

When using the full trigger configuration builder, select **Twilio** as the system. Available data pills:

- From Number
- Body
- Channel
- Message SID
- Media URLs

---

## 8. Webhook Configuration

Vee exposes two webhook endpoints for Twilio:

| Endpoint | Purpose |
|---|---|
| `/functions/v1/twilio-webhook` | Receives inbound SMS/WhatsApp messages |
| `/functions/v1/twilio-status-callback` | Receives delivery status updates |

### Inbound webhook

Configure this in Twilio Console under your phone number's messaging settings. The URL is displayed on the integration page with a copy button.

When a message arrives:
1. The webhook identifies which integration owns the receiving number.
2. The message is logged to the audit trail.
3. Matching STARs are triggered (via subscriptions or fallback scan).
4. An empty TwiML `<Response/>` is returned to suppress Twilio auto-replies.

### Status callback

This is set automatically on every outbound message — no manual configuration needed. Twilio posts delivery updates (queued → sent → delivered or failed) and Vee updates the message status in real time.

---

## 9. Security — Signature Verification

Twilio signs every webhook request with an `X-Twilio-Signature` header using HMAC-SHA1. You can enable verification to reject spoofed requests.

### Enabling

1. On the Twilio integration page, find **Webhook Signature Verification** in the connection card.
2. Toggle it on.

When enabled:
- Every inbound webhook request must include a valid `X-Twilio-Signature` header.
- The signature is validated against your Auth Token using HMAC-SHA1.
- Requests with missing or invalid signatures are silently rejected (200 OK returned to prevent Twilio retries).

### When to enable

- **Production environments** — recommended for security.
- **Development/testing** — can be left off if you're sending test requests manually.

---

## 10. Delivery Status Tracking

Every outbound message goes through a lifecycle:

```
Queued → Sent → Delivered
                 ↘ Undelivered
                 ↘ Failed
```

Status updates arrive via the status callback webhook and are reflected in the message log automatically.

### WhatsApp 24-hour window

WhatsApp has a 24-hour messaging window rule. If a recipient hasn't messaged you in the last 24 hours, outbound messages will fail with error code 63016. The error message explains:

> "WhatsApp 24-hour messaging window has closed. The recipient must message you first, or use a pre-approved template."

### Rate limiting

If Twilio returns HTTP 429, Vee surfaces the error:

> "Rate limited by Twilio. Please wait and try again."

---

## 11. Troubleshooting

### "No active Twilio integration"

This error appears when sending a test message from the canvas if Twilio is not connected for your current product. Go to Integrations > Twilio and connect.

### Inbound messages not triggering STARs

Check the following:
1. **Webhook URL** — verify it's configured correctly in Twilio Console.
2. **Phone number active** — ensure the receiving number is active in the Phone Numbers card.
3. **STAR enabled** — the STAR must be enabled (not paused).
4. **Channel filter** — if set to "SMS Only", WhatsApp messages won't trigger (and vice versa).
5. **Subscription** — if subscriptions exist for the phone number, only subscribed STARs fire.
6. **Signature verification** — if enabled, ensure Twilio is sending properly signed requests.

### Messages showing as "Failed"

Check the message log for an error code. Common Twilio error codes:
- **63016** — WhatsApp 24-hour window closed
- **21211** — Invalid "To" phone number
- **21608** — Unverified number (trial accounts can only send to verified numbers)

### Trigger variables not resolving

Ensure:
- The trigger node is a **Twilio Message** trigger (not a generic event trigger).
- Variable syntax is correct: `{{trigger.body}}` not `{{body}}`.
- The STAR was saved after configuring the trigger (the bug fix in Phase 3 ensures channel/from filters are now properly saved).

---

## Deployment Notes

After merging updates, edge functions must be deployed separately:

```bash
supabase functions deploy twilio-webhook
supabase functions deploy twilio-messaging
supabase functions deploy twilio-connect
supabase functions deploy twilio-status-callback
```

Database migrations run automatically on `supabase db push` or via the Supabase dashboard.
