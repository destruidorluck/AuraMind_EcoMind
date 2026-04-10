
  # AuraMind Web

  Frontend Vite + React do monorepo AuraMind.

  ## Running the code

  Run `pnpm install` from the repository root.

  Run `pnpm dev` from the repository root, or `pnpm --dir web dev`.

  ## Gemini backend for chat

  The Home and Chat pages now call `/api/chat` with `provider: gemini`.

  To run the backend from the monorepo:

  1. Configure `server/.env` with `GEMINI_API_KEY` and the other providers you want to use.
  2. Start one backend option:
  - `npm run server:py`
  - `npm run server:ts`

  Default backend URL is `http://localhost:3002`.

  ## Voice capture on other devices

  - AI voice output (`/api/tts`) works over local network.
  - Microphone capture in browsers usually requires a secure context (HTTPS or localhost).
  - On `http://192.168.x.x:5173`, text chat and TTS work, but mic capture may be blocked by the browser security policy.
  
