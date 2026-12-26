# Sursolid Care Intelligence

An independent prototype of an AI Care Message Assistant. It turns caregiver updates into structured tasks, follow-ups, and a concise family briefing.

## Stack
- Next.js App Router
- React and TypeScript
- Plain CSS
- OpenAI API (optional, for AI-powered analysis)

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Enable AI analysis

Add an OpenAI API key to `.env.local`:

```bash
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-4o-mini
```

Without an API key, the app uses a clearly labelled local demo analyzer so the interface can still be tested. Do not enter real patient or caregiver information into this prototype. Use fictional/sample messages only until Sursolid approves an integration and appropriate privacy/security controls are in place.

## Deploy

Import this repository into Vercel. Add `OPENAI_API_KEY` and optionally `OPENAI_MODEL` to the project's environment variables to enable AI analysis.
