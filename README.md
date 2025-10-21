# Remote Claude Code Terminal

Run Claude Code on remote repositories from anywhere via a web-based terminal. Perfect for managing code changes on the go from any device, including mobile.

## Features

- 🌐 **Web-Based Terminal** - Access from any browser
- 📱 **Mobile-Friendly** - Optimized for phones and tablets
- 🔄 **Real-Time Streaming** - Watch Claude work live
- 🗂️ **Multiple Sessions** - Manage concurrent sessions with tabs
- 💾 **Session Persistence** - Sessions survive across devices and page refreshes
- 🔒 **Secure** - Repository whitelist, auto-branch creation
- 🚀 **Auto PR Creation** - Commits and opens pull requests automatically
- ⚡ **Serverless** - Runs on Cloudflare Workers + Sandboxes

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Set secrets**
   ```bash
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler secret put GITHUB_TOKEN
   ```

3. **Configure repositories**
   Edit `wrangler.toml`:
   ```toml
   [vars]
   ALLOWED_REPOS = '["your-org/your-repo"]'
   ```

4. **Deploy**
   ```bash
   npx wrangler deploy
   ```

5. **Access**
   Open the deployed URL and start a session!

## Architecture

```
Web UI (Terminal) ↔ WebSocket ↔ Durable Object ↔ Sandbox ↔ Claude Code
                                      ↓
                                 GitHub API (PRs)
```

## How It Works

1. Web UI connects to Durable Object via WebSocket
2. Durable Object creates an isolated Cloudflare Sandbox per session
3. Sandbox runs Claude Code in headless mode with streaming output
4. Claude makes code changes, commits, and opens a PR
5. Session persists across devices and auto-cleans up when complete

## Prerequisites

- **Cloudflare Workers Paid Plan** (required for Sandbox SDK)
- **Anthropic API Key** ([Get one here](https://console.anthropic.com/))
- **GitHub Personal Access Token** with `repo` scope ([Create here](https://github.com/settings/tokens))

## GitHub Token Setup

1. Go to https://github.com/settings/tokens
2. Click "Generate new token (classic)"
3. Select scopes:
   - ✅ `repo` (Full control of private repositories)
4. Copy the token and save it as a Wrangler secret:
   ```bash
   npx wrangler secret put GITHUB_TOKEN
   ```

## Configuration

Edit `wrangler.toml`:

```toml
[vars]
ALLOWED_REPOS = '["org/repo1", "org/repo2"]'
```

## Usage

1. Open the deployed URL
2. Click "+" to create a new session
3. Select a repository from the whitelist
4. Enter a task description
5. Watch Claude work in real-time
6. PR is automatically created when complete
7. Session auto-closes after 3 seconds

## Development

```bash
# Install dependencies
npm install

# Run locally (note: requires Cloudflare Sandbox which only works in production)
npx wrangler dev

# Deploy to production
npx wrangler deploy

# View logs
npx wrangler tail
```

## Tech Stack

- **Cloudflare Workers** - Serverless edge compute
- **Durable Objects** - Stateful WebSocket management
- **Cloudflare Sandboxes** - Isolated Linux containers
- **Claude Code** - AI-powered code generation
- **TypeScript** - Type-safe implementation

## Security

- Repository whitelist prevents unauthorized access
- All changes go to new branches, never main
- GitHub token stored as encrypted Wrangler secret
- Sandboxes are isolated per session

## Troubleshooting

**"Invalid API key"**
- Ensure ANTHROPIC_API_KEY is set: `npx wrangler secret put ANTHROPIC_API_KEY`

**"Repository not whitelisted"**
- Add repo to ALLOWED_REPOS in `wrangler.toml`

**"Container error"**
- Ensure you're on Cloudflare Workers Paid plan
- Sandboxes only work in production, not local dev

**Sessions not persisting**
- Check browser console for errors
- Verify WebSocket connection is established

## License

MIT
