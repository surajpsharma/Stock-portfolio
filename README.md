# TradeLedger AI

A mobile-responsive trading journal and portfolio analytics platform for Indian markets.

## Planned stack
- Next.js, React, TypeScript, Tailwind CSS
- Supabase Auth, PostgreSQL, and private Storage
- Deterministic financial calculations with decimal arithmetic
- Screenshot-assisted trade import with human review

## Product principles
- Support Groww, Zerodha, Upstox, Angel One, 5paisa, Dhan, and other brokers.
- Support equity delivery, intraday, and derivatives.
- Treat orders and executions separately; rejected or cancelled orders do not create P&L.
- Keep financial calculations deterministic and auditable; AI interprets questions but does not invent totals.
- Never request broker passwords or OTPs.

## Status
Project initialized. Application implementation and Supabase schema are next.
