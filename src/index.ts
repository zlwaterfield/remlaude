import type { Env } from './types';
import { ClaudeSession } from './session';
import { generateTerminalUI } from './ui';

// Export Sandbox from Cloudflare SDK
export { Sandbox } from '@cloudflare/sandbox';
export { ClaudeSession };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Serve the terminal UI
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(generateTerminalUI(), {
        headers: {
          'content-type': 'text/html',
          'cache-control': 'no-cache'
        },
      });
    }

    // WebSocket connection for session
    if (url.pathname === '/ws') {
      const id = env.CLAUDE_SESSIONS.idFromName('global');
      const obj = env.CLAUDE_SESSIONS.get(id);
      return obj.fetch(request);
    }

    // API endpoint for listing active sessions
    if (url.pathname === '/api/sessions') {
      const id = env.CLAUDE_SESSIONS.idFromName('global');
      const obj = env.CLAUDE_SESSIONS.get(id);
      return obj.fetch(new Request(`${url.origin}/sessions`));
    }

    // API endpoint for listing allowed repos
    if (url.pathname === '/api/repos') {
      try {
        const repos = JSON.parse(env.ALLOWED_REPOS);
        return Response.json({
          repos,
          count: repos.length,
        });
      } catch (error) {
        return Response.json(
          { error: 'Failed to parse allowed repos' },
          { status: 500 }
        );
      }
    }

    // Health check endpoint
    if (url.pathname === '/health') {
      return Response.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
      });
    }

    return new Response('Not Found', { status: 404 });
  },
};
