# Remote Claude Code Terminal

Web-based terminal for running Claude Code on remote repositories from any device.

## What This Does

Lets you run Claude Code tasks on GitHub repositories through a browser interface. Perfect for making quick code changes from your phone or any device.

## Tech Stack

- **Cloudflare Workers** - Serverless backend
- **Durable Objects** - Session state & WebSocket management
- **Cloudflare Sandboxes** - Isolated Linux containers running Claude Code
- **TypeScript** - Type-safe implementation

## How It Works

```
Browser → WebSocket → Durable Object → Sandbox → Claude Code → GitHub PR
```

1. User opens web UI and starts a session with a task
2. Durable Object creates an isolated sandbox
3. Sandbox runs Claude Code in headless mode
4. Claude makes changes and streams output back to UI
5. Changes are auto-committed and a PR is opened
6. Session persists across devices

## Key Features

- 📱 Mobile-friendly terminal UI
- 🔄 Real-time streaming output
- 🗂️ Multiple concurrent sessions (tabs)
- 💾 Sessions persist across devices/refreshes
- 🔒 Repository whitelist for security
- 🚀 Auto PR creation when complete
- ⚡ Runs on edge (Cloudflare Workers)

## File Structure

```
src/
├── index.ts       # Worker entry point, routing
├── session.ts     # Durable Object managing sessions & Claude execution
├── types.ts       # TypeScript types
└── ui.ts          # Terminal web interface

Dockerfile         # Sandbox image (Node.js + Claude CLI + Git)
wrangler.toml      # Cloudflare config & repo whitelist
```

## Setup

1. Install: `npm install`
2. Set secrets:
   ```bash
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler secret put GITHUB_TOKEN
   ```
3. Configure repos in `wrangler.toml`:
   ```toml
   [vars]
   ALLOWED_REPOS = '["your-org/repo"]'
   ```
4. Deploy: `npx wrangler deploy`

## Usage

1. Open deployed URL
2. Click "+" to create session
3. Select repo and enter task
4. Watch Claude work in real-time
5. PR auto-created when complete
6. Tab auto-closes after 3 seconds

## Important Notes

- Requires **Cloudflare Workers Paid Plan** (for Sandboxes)
- Sandboxes only work in production, not local dev
- Sessions auto-cleanup when complete
- All changes go to new branches, never main

## Session Lifecycle

1. **Create** - User initiates task
2. **Setup** - Clone repo, create branch, configure environment
3. **Execute** - Claude Code runs in headless mode
4. **Complete** - Commit changes, create PR
5. **Cleanup** - Close sandbox, delete session after 3s

## Security

- Repository whitelist prevents unauthorized access
- Isolated sandboxes per session
- Encrypted secrets via Wrangler
- Branch isolation (never touches main)
- GitHub token with minimal required scopes

## Troubleshooting

**Container errors** → Ensure paid plan and production deployment
**API key invalid** → Set with `npx wrangler secret put ANTHROPIC_API_KEY`
**Repo not whitelisted** → Add to `ALLOWED_REPOS` in `wrangler.toml`
**Sessions not persisting** → Check browser console for WebSocket errors
