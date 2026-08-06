# IrieAuto — Shop Operating System 🇯🇲

A premium, production-grade v1 of a complete mechanic shop operating system built
for Jamaican auto repair businesses. Calm, simple, and welcoming: bright blue and
white with a hint of silver, in a modern, subtle-3D interface.

## Pages

| Page | Highlights |
|---|---|
| **Dashboard** | JMD revenue hero, today's jobs, appointments, low-stock alerts, weekly revenue chart |
| **Jobs** | Kanban board (Intake → Diagnosing → In Progress → Waiting on Parts → Ready) + list view |
| **Digital Inspections** | 42-point checklist with pass/warn/fail 3D toggles, before/after photo upload zones, signature canvas |
| **Appointments** | Interactive month calendar + list view |
| **Customers** | CRM list with search, full profiles, lifetime spend, shop notes |
| **Vehicles** | 3D-tilt vehicle cards, Jamaican licence plates, service-history timelines |
| **Invoices & Estimates** | GCT-aware documents; Lynk, NCB Quisk, Bank Transfer, PayPal, and Cash |
| **Parts Inventory** | Smart low-stock indicators with reorder actions |
| **Messaging** | WhatsApp / SMS / in-app communication center with working composer |
| **AI Dialer** | Calls every lead in a Google Sheet with a cloned voice, live transcripts, outcomes written back to the row |
| **Analytics** | Revenue vs target, service-line mix, payment mix, technician performance |

## Tech

- **React 18 + TypeScript + Vite**
- **Tailwind CSS** with a custom 3D design system (soft extruded cards, micro-bevels,
  light sheen, frosted panels); green/amber/red are reserved for status meaning
  (pass / warn / fail, paid / overdue)
- **Custom SVG charts** — palette validated for color-vision-deficiency safety and
  contrast (blue `#2E77D0`, gold `#C08A10`, green `#1E7A4A`, violet `#8A5BC8`)
- **Sora** headings / **Inter** UI text
- Fully responsive: collapsible sidebar on desktop, 3D pressed bottom nav on mobile
- Realistic Jamaican mock data: plates, JMD formatting, GCT (15%), local suppliers
  and payment rails

## Run

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check + production build
npm run preview  # serve the production build
```

## Google sign-in

The app is gated behind a login screen with **Sign in with Google** (Google
Identity Services) plus a demo account for trying it out without setup.

1. In [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials),
   create an **OAuth client ID** of type **Web application**.
2. Add your URLs to **Authorized JavaScript origins**:
   `http://localhost:5173` for dev, plus your production domain.
3. Copy `.env.example` to `.env` and paste the client ID into
   `VITE_GOOGLE_CLIENT_ID`. (On Vercel, add it under Project → Settings →
   Environment Variables instead.)

Until a client ID is configured, the login screen shows the demo entrance only.
The Google ID token is currently decoded client-side for profile display; when
a backend is added (Supabase/Lovable Cloud), verify the token server-side.

## AI Dialer

`server/` holds a companion service that dials the leads in a Google Sheet with a
custom, human-sounding voice: Twilio for the call, Deepgram for hearing, Claude
for the conversation, and an ElevenLabs cloned voice for speech — all streaming,
so it interrupts and gets interrupted like a person. Outcomes are written back to
the sheet row they came from.

Compliance is wired in rather than optional: an AI disclosure is spoken before
the opening line on every call, calling hours are checked in each lead's own
timezone, spoken opt-outs end the call and stick, and any request for a human
transfers immediately. See [`server/README.md`](server/README.md) for setup.

```bash
cd server && npm install && cp .env.example .env   # fill in the keys
npm run sheet:check     # confirm the sheet reads correctly
npm run voice:preview   # hear the voice before anyone else does
npm run dev
```

The **AI Dialer** page runs against that service when `VITE_DIALER_API` points at
it. Without it the page runs a simulation so the workflow is still explorable —
no calls are placed.

## Run with Docker

Multi-stage build: Node 22 compiles the app, nginx serves the static output
(~50 MB final image, SPA fallback and asset caching preconfigured).

```bash
docker build -t irieauto .
docker run -p 8080:80 irieauto
# or
docker compose up -d
```

Then open http://localhost:8080.

## Next step

Integrate Lovable Cloud (or Supabase) for authentication, persistent data,
photo uploads, and live payments. All data currently lives in
`src/data/mock.ts` behind typed interfaces, so swapping in a real backend is a
matter of replacing that module with API calls.
