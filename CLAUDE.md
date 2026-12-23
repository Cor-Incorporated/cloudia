# CLAUDE.md

This file provides guidance when working in this repository.

## Project Overview

Cloudia is a React TypeScript AI reception UI for B2B intake and ambassador conversations. It uses an eight-expression PNG avatar and delegates every AI conversation to corsweb's server-side contact-chat Worker. The browser must never contain an AI provider API key, Google service-account credential, or provider-specific model configuration.

## Commands

- `npm install` - Install dependencies
- `npm run dev` - Start the Vite development server
- `npm test` - Run contact-chat client tests
- `npm run test:intents` - Validate the seven canonical intent keys
- `npm run build` - Build for production
- `npm run preview` - Preview the production build

## Local Environment

Optional `.env.local` values:

```env
VITE_CONTACT_API_BASE=https://your-contact-worker.example.com
VITE_CONTACT_CHAT_MOCK=1
GOOGLE_CALENDAR_ICAL_URL=your_google_calendar_ical_url
VITE_GA4_ID=G-XXXXXXXXXX
```

Leave `VITE_CONTACT_API_BASE` empty when Cloudia is mounted on the same origin as corsweb. Do not add Gemini, Vertex, access-token, or service-account secrets to Vite variables; every `VITE_*` value is public browser configuration.

## Architecture

### Conversation Gateway

1. `ChatInput` sends user text to `App`.
2. `App` bounds the conversation with `toApiMessages`.
3. Both `intake` and `ambassador` modes call `POST /api/contact/chat` through `services/contactChatClient.ts`.
4. The request includes validated `mode`, `locale`, and `intent`. `source` is an allow-listed entry source (five `industry-*` values, `corsweb-contact-primary`, `corsweb-launcher`, `corsweb-launcher-fallback`) or the fixed client tag `cloudia`. Only the five industry values change the first reply. The raw query is never copied in.
5. corsweb's Worker builds the mode-specific system instruction and company context, calls Vertex Gemini, and normalizes the response.
6. Cloudia renders the plain-text `reply` and derives an avatar expression from the normalized workflow result.

Provider failures use a generic localized message and a retry button. The notice also opens this app's own message form. Do not link to a contact form on corsweb: corsweb keeps no form (corsweb ADR-0005, 2026-09-13 revision) and its /contact/ page only reopens this chat, so the link would loop (corsweb #352). Do not display upstream response bodies, status details, credentials, or raw model output.

### PII Boundary

- `/api/contact/chat` receives non-confidential conversation content only.
- Name, email, and company are collected in the final handoff step and sent to `/api/contact/submit`.
- Submit PII must not be copied into chat requests, model prompts, console output, or browser diagnostics.
- The Worker owns provider authentication, validation, classification, persistence, and email delivery.
- Analytics (`services/analytics.ts`, README "Analytics (GA4)") sends only the two event names, the intent key and
  allow-listed utm values. Never add typed text, names, email, session ids, receipt numbers or raw URL query
  parameters to an event or to `page_location`. Count a completion only through `submitContactInquiry`, after the
  Worker answered with a receipt.

### Modes and Intents

- `intake` is the default, polite B2B contact flow.
- `ambassador` is enabled with `?mode=ambassador` and uses the same server gateway.
- The first screen asks for an industry and a topic (`constants/consultation.ts`), then starts the conversation. The pair is
  sent as the optional `industry` and `topic` enums and is never turned into `source=industry-*`. The values are shared with
  corsweb's Worker through `constants/fixtures/consultation-selection.v1.json`; change both repositories together.
- `components/MessageForm.tsx` sends a message without the AI, straight to `/api/contact/submit`. Deep link:
  `?form=message&topic=<topic>&industry=<industry>` (allow-listed values only).
- Both forms that post to `/api/contact/submit` carry a Cloudflare Turnstile token (`components/BotCheck.tsx`,
  `services/turnstile.ts`). The script loads only when a form opens. The site key works on cor-jp.com only; other hosts
  skip the check unless `VITE_TURNSTILE_SITE_KEY` is set. A missing token does not block the request here: the Worker
  decides, and a refusal keeps the input and shows our email address.
- The seven canonical intent keys live in `constants/intents.ts`; unknown values normalize to no selection.
- Contact embedding uses the same-origin API by default and may set `?intent=` for initial selection.

### Avatar

- Assets: `public/assets/avatar/cloudia-{emotion}.png`
- Emotions: `HAPPY`, `ANGRY`, `SAD`, `ENJOYING`, `SURPRISED`, `SHY`, `THINKING`, `PROUD`
- Missing assets fall back to CSS placeholders so chat remains usable.

### Calendar

The legacy calendar parser supports Google Calendar public iCal data, UTF-8 Japanese content, upcoming-event filtering, and localized formatting. Netlify configuration remains only for this legacy calendar preview endpoint; there is no Netlify AI function.

## Implementation Rules

- Keep AI provider names, model IDs, credentials, prompts, company context, and tools on the server.
- Preserve the response contract `{ reply, classification, readyForContact }` while Worker v2 fields are introduced.
- Send chat replies as plain text and keep history bounded to prevent oversized requests.
- Maintain Japanese and English UI behavior and the existing CSS avatar fallback.
- Run tests, the intent self-test, a production build, and a bundle secret scan for conversation-client changes.
