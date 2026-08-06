# IrieAuto AI Dialer

An outbound auto-dialer that reads leads from a Google Sheet, calls them with a
custom cloned voice, holds a real conversation, and writes the outcome back into
the sheet row it came from.

```
Google Sheet ──▶ dialer engine ──▶ Twilio ──▶ the lead's phone
     ▲                │                            │
     │                │        μ-law 8 kHz audio   │
     │                ▼                            ▼
 outcome        Deepgram (hears) ──▶ Claude (thinks) ──▶ ElevenLabs (speaks)
 written back
```

Every leg is streaming, so the reply starts while the sentence is still being
generated, and the assistant stops talking the moment the other person starts.

## What makes it sound human rather than like a phone tree

- **Cloned voice at telephone format.** Speech is generated directly as
  `ulaw_8000` instead of being downsampled afterwards, which is what usually
  makes a cloned voice go tinny on a call.
- **Word-level streaming.** Claude's tokens flow into ElevenLabs as they arrive
  (`eleven_flash_v2_5`), so there is no "thinking" pause between turns.
- **Barge-in.** Deepgram's voice-activity events cancel generation, clear the
  audio Twilio has buffered, and hand the turn back — interrupting works the way
  it does with a person.
- **Short turns by instruction.** The system prompt forbids monologues, lists and
  markdown, and asks for contractions and one-or-two-sentence answers.

## Before you dial anyone

Outbound calling is regulated — TCPA and the FTC Telemarketing Sales Rule in the
US, CRTC rules in Canada, and local equivalents elsewhere. Several jurisdictions
now also require callers to disclose that the voice is AI. These are built in as
hard gates, not settings you can forget:

| Guardrail | Behaviour |
|---|---|
| AI disclosure | `AI_DISCLOSURE` is spoken before your opening line on every call. You can reword it; you cannot remove it. |
| Calling hours | Checked in the **lead's** timezone (from a `timezone` column, else inferred from the number), default 9am–8pm, Mon–Sat. |
| Opt-outs | "take me off your list", "stop calling", and a dozen other phrasings end the call, add the number to the do-not-call list, and mark the row. Matched before the model gets a say. |
| Human handoff | Any request for a person transfers to `TWILIO_TRANSFER_TO` immediately, no persuasion. |
| Attempt caps | `DIALER_MAX_ATTEMPTS` tries per lead, `DIALER_RETRY_MINUTES` apart. |
| Honesty | The assistant must say it is an AI whenever asked. It is instructed never to invent prices or availability, and never to ask for card or bank details. |

You still need consent to call the people in your sheet, and you should scrub
against the national DNC registry that applies to you — this service only knows
about numbers it has been told about.

## Checking the rules hold

```bash
npm test
```

Runs the self-checks over the logic that decides who gets called and when —
calling windows across timezones, opt-out phrase matching, retry timing, number
parsing, and the disclosure. No framework, no network, no credentials needed.

## Setup

### 1. Install

```bash
cd server
npm install
cp .env.example .env
```

### 2. Google Sheets

1. In Google Cloud Console, create a **service account** and download its JSON key.
2. Enable the **Google Sheets API** for that project.
3. Share your sheet with the service account's `client_email` as an **Editor**.
4. Put the JSON into `GOOGLE_SERVICE_ACCOUNT_JSON` (raw or base64) and the sheet
   id from its URL into `SHEET_ID`.

Column headers are matched loosely, so most existing sheets work untouched:

| What it needs | Headers it accepts |
|---|---|
| Name | `Name`, `Full Name`, `Contact`, `Customer`, or `First Name` + `Last Name` |
| Phone | `Phone`, `Mobile`, `Cell`, `Number`, `Contact Number`, `WhatsApp` |
| Optional | `Email`, `Company`, `Notes`, `Timezone`, `Country` |

Any other column is passed to the assistant as context for that lead. The dialer
adds six columns of its own the first time it runs — `Call Status`, `Attempts`,
`Last Called`, `Call Summary`, `Appointment`, `Recording` — and keeps them
current.

Check it before going near the phone:

```bash
npm run sheet:check
```

That prints how each column was read, which rows are dialable, and which were
skipped and why.

### 3. The voice

1. In ElevenLabs, clone a voice **from a recording you have the right to use** —
   your own, or a colleague's with their permission. Cloning someone else's voice
   without consent is illegal in a growing number of places.
2. Put the API key in `ELEVENLABS_API_KEY`, then:

```bash
npm run voice:preview
```

It lists the voices on the account with their ids, and renders a sample line to
`voice-preview.mp3` so you can hear it. Paste the id you want into
`ELEVENLABS_VOICE_ID`.

Tuning: raise `ELEVENLABS_STABILITY` if the delivery wanders, lower it for more
expression. `ELEVENLABS_STYLE` above ~0.5 sounds theatrical on a phone line.

### 4. Ears and brains

- `DEEPGRAM_API_KEY` — streaming transcription (`nova-3`).
- `ANTHROPIC_API_KEY` — the conversation itself.

### 5. Telephony

Buy a Twilio number with voice capability, then set `TWILIO_ACCOUNT_SID`,
`TWILIO_AUTH_TOKEN` and `TWILIO_FROM_NUMBERS`. Twilio has to reach this service
over HTTPS, so in development:

```bash
ngrok http 8787          # then paste the https URL into PUBLIC_BASE_URL
```

### 6. Run it

```bash
npm run dev
```

The service boots even when pieces are missing and reports what is still needed
at `GET /health`, so you can wire it up one integration at a time.

## First call

Always ring yourself first:

```bash
curl -X POST localhost:8787/api/campaigns/<id>/test-call \
  -H 'authorization: Bearer $API_TOKEN' \
  -H 'content-type: application/json' \
  -d '{"phone":"+18765550123","name":"Yourself"}'
```

The dashboard has a **Test call** button that does the same thing. You will hear
exactly what a lead hears, disclosure included.

Then start a campaign from the dashboard, or:

```bash
curl -X POST localhost:8787/api/campaigns/<id>/start -H 'authorization: Bearer $API_TOKEN'
```

Start with `DIALER_MAX_CONCURRENT=1` and watch a few calls in the live transcript
before turning the volume up.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Boot state and what configuration is missing |
| GET | `/api/status` | Features, guardrails in force, dialer settings |
| GET/POST | `/api/campaigns` | List / create campaigns |
| PATCH | `/api/campaigns/:id` | Edit the script |
| POST | `/api/campaigns/:id/sync` | Re-read the sheet |
| POST | `/api/campaigns/:id/{start,pause,stop}` | Run control |
| POST | `/api/campaigns/:id/test-call` | Ring a number you own |
| POST | `/api/campaigns/:id/leads/:leadId/call` | Dial one lead now |
| GET | `/api/calls`, `/api/calls/:id` | Call records and transcripts |
| GET/POST/DELETE | `/api/dnc` | Do-not-call list |
| GET | `/api/events` | SSE stream powering the live dashboard |

Everything under `/api` requires `Authorization: Bearer $API_TOKEN` (the SSE
endpoint also accepts `?token=`). Twilio webhooks under `/twiml` are verified by
signature instead — leave `TWILIO_VALIDATE_SIGNATURE=true` in production.

## Notes on running it

- **State.** Campaign and call state lives in `DATA_DIR/dialer.json`; the sheet
  stays the system of record for leads. A restart mid-campaign pauses it rather
  than resuming blind, since the call legs died with the process.
- **Concurrency** is capped by `DIALER_MAX_CONCURRENT` and paced by
  `DIALER_PACING_SECONDS`. Keep concurrency at or below the number of people who
  can actually take a transfer.
- **Voicemail** is detected asynchronously by Twilio AMD; the assistant leaves a
  short message and hangs up rather than talking to a beep.
- **Cost** per answered minute is roughly Twilio voice + Deepgram + ElevenLabs +
  Claude. Check current pricing with each provider before a large run.
- **Deploy** anywhere that allows long-lived WebSockets (Fly, Railway, Render, a
  VM). Serverless platforms will not work — media streams are persistent
  connections.
