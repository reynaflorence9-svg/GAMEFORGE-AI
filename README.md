# GAMEFORGE AI

An AI-assisted game creation studio. Describe a game in natural language, choose a genre and art direction, generate a structured game design, and preview a playable 2D prototype.

## Features
- Arabic-first, responsive studio UI.
- Prompt-to-game-design workflow.
- Genre, art direction, platform, and difficulty controls.
- Playable browser demo with keyboard and touch controls.
- Optional server-side AI integration using an OpenAI-compatible Chat Completions endpoint.
- No API key is ever sent to the browser.

## Requirements
- Node.js 18+
- Optional: an API key for an OpenAI-compatible chat-completions provider.

## Run
```bash
npm install
cp .env.example .env
# Add your provider key and model to .env (optional for demo mode)
npm start
```
Open http://localhost:3000.

Without an API key, the app still works in demo mode and produces a local structured game concept. With a configured provider, the server asks the model for a structured game specification. AI output is untrusted input and is validated before being returned.

## Environment
See `.env.example`. Never commit real credentials.

## Project status
This is a working foundation, not a magical one-click AAA game generator. The current runtime previews a simple 2D collection game. Further milestones: scene editor, asset generation adapters, reusable game templates, project persistence, export pipeline, audio, 3D, automated playtesting, and publishing.

## Safety and quality
Generated designs are suggestions. Test game balance, accessibility, performance, and content before publishing. Avoid manipulative engagement mechanics; prioritize player agency and healthy play sessions.
