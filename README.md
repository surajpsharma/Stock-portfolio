# TradeLedger AI

A mobile-responsive trading journal and portfolio analytics app for Indian markets.

## Stack
- Next.js 16, React 19, TypeScript
- Supabase Auth, Postgres and private Storage
- Decimal-safe financial calculations (planned in the calculation service)
- Screenshot-assisted imports with human review

## Local setup
1. Install Node.js 22 or later.
2. Copy `.env.example` to `.env.local`.
3. Add your Supabase project URL and publishable key from Supabase **Project Settings → API Keys**.
4. Run `npm install`, then `npm run dev`.
5. Open http://localhost:3000.

## Security
- The browser uses only the Supabase publishable key.
- Never add a Supabase secret/service-role key to a `NEXT_PUBLIC_*` variable.
- User-owned rows are protected by RLS; broker-import files live in a private bucket.
- Never enter broker passwords or OTPs into this app.

## Current status
- Responsive landing page and email/password sign-in + account creation.
- Authenticated dashboard reads the signed-in user's orders and execution count.
- Core Supabase tables and private import bucket are provisioned.
- Screenshot OCR, review workflow, fill matching, P&L and charges engine are next.
