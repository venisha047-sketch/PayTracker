# PayTrackr

A personal payment tracker. You log incoming and outgoing payments, tag them, and the dashboard shows monthly totals, category breakdowns, and recurring obligations. I built it because the existing finance apps either want too much access to my bank or bury the workflow under features I don't use.

## Stack

- **Next.js 15** (App Router) + **TypeScript**
- **Supabase** — Postgres, Auth, Row-Level Security
- **Tailwind CSS** + custom UI primitives
- **Recharts** for the monthly chart
- Server actions for mutations, server components for reads

## What it does

- **Log payments fast.** One modal, keyboard-first. Amount, category, date, optional notes. Defaults pre-fill so a typical entry takes under five seconds.
- **Recurring tracker.** Mark a payment as recurring and the system reminds you when it's due — rent, subscriptions, loan payments.
- **Monthly view.** A 12-month chart of net flow with hover detail. Click any month to drill into entries.
- **Category budgets.** Set a soft cap per category, get a visual when you're approaching it. No nagging.
- **Settings tab.** Currency, timezone, recurring payment defaults.

## Architecture decisions

- **Supabase RLS, not Next.js middleware, gates user data.** Every query is filtered server-side at the Postgres level, so a leaky route handler can't expose another user's rows.
- **Server actions over API routes.** Mutations are colocated with the components that trigger them. Easier to read, harder to misuse.
- **No client-side caching layer.** Server components revalidate on the actions that mutate data. Simpler than introducing TanStack Query for this scale.
- **Dollar amounts stored as integer cents.** Float math on money is a bug waiting to happen.

## Run locally

```bash
npm install
cp .env.example .env.local  # NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev
```

Run the SQL in `supabase/migration.sql` against your Supabase project to create the tables and RLS policies.

## Demo

Demo deploy: see live URL in the portfolio site.
Demo login: `demo@paytrackr.app` / `paytrackr-demo-2026`

## Status

Live and working. I track my own finances on it. Recurring detection is the next thing I want to improve — right now it's manual tagging, but the data is there to auto-suggest.

---

Built by [Venisha Trivedi](https://github.com/venisha047-sketch).
