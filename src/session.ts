import { DurableObject } from 'cloudflare:workers';
import type { Env, SessionData, ClientMessage, ServerMessage, OutputStyle, ClaudeStreamMessage } from './types';
import { getSandbox } from '@cloudflare/sandbox';

export class ClaudeSession extends DurableObject {
  private sessions: Map<string, SessionData> = new Map();
  private sandboxes: Map<string, any> = new Map();
  private websockets: Map<string, WebSocket> = new Map();
  private env: Env;

  constructor(state: DurableObjectState, env: Env) {
    super(state, env);
    this.env = env;
    // Load sessions from storage on initialization
    this.loadSessions();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // API endpoint to list active sessions
    if (url.pathname === '/sessions') {
      const activeSessions = Array.from(this.sessions.values())
        .filter(s => s.status !== 'terminated')
        .map(s => ({
          id: s.id,
          repo: s.repo,
          branch: s.branch,
          task: s.task,
          status: s.status,
          createdAt: s.createdAt,
          lastActivity: s.lastActivity,
        }));

      return Response.json({ sessions: activeSessions });
    }

    // Handle WebSocket upgrade
    if (request.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      await this.handleWebSocket(server as WebSocket);

      return new Response(null, {
        status: 101,
        webSocket: client,
      });
    }

    return new Response('Expected WebSocket', { status: 426 });
  }

  async handleWebSocket(ws: WebSocket) {
    ws.accept();

    const sessionId = crypto.randomUUID();
    const session: SessionData = {
      id: sessionId,
      repo: null,
      branch: null,
      status: 'initializing',
      output: [],
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
    };

    this.sessions.set(sessionId, session);
    this.websockets.set(sessionId, ws);

    // Save session to storage
    await this.saveSession(sessionId);

    // Send initial session info
    this.sendMessage(ws, {
      type: 'session_created',
      sessionId,
      timestamp: new Date().toISOString(),
    });

    ws.addEventListener('message', async (event) => {
      try {
        const message: ClientMessage = JSON.parse(event.data as string);
        await this.handleMessage(sessionId, message);
      } catch (error) {
        this.sendMessage(ws, {
          type: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });

    ws.addEventListener('close', async () => {
      await this.cleanupSession(sessionId);
    });
  }

  private async handleMessage(sessionId: string, message: ClientMessage) {
    const session = this.sessions.get(sessionId);
    const ws = this.websockets.get(sessionId);
    if (!session || !ws) return;

    session.lastActivity = new Date().toISOString();

    switch (message.type) {
      case 'init':
        await this.initializeSession(sessionId, message);
        break;

      case 'input':
        await this.sendInput(sessionId, message.text);
        break;

      case 'interrupt':
        await this.interruptSession(sessionId);
        break;

      case 'commit':
        await this.commitAndPush(sessionId, message);
        break;
    }
  }

  private async initializeSession(
    sessionId: string,
    config: { repo: string; branch?: string; task?: string }
  ) {
    const session = this.sessions.get(sessionId);
    const ws = this.websockets.get(sessionId);
    if (!session || !ws) return;

    try {
      // Validate repository
      const allowedRepos = JSON.parse(this.env.ALLOWED_REPOS);
      if (!allowedRepos.includes(config.repo)) {
        this.sendMessage(ws, {
          type: 'error',
          error: `Repository '${config.repo}' is not whitelisted`,
        });
        return;
      }

      session.repo = config.repo;
      session.branch = config.branch || `claude-session-${Date.now()}`;
      session.task = config.task;
      session.status = 'setting_up';

      // Show session details
      this.sendOutput(sessionId, `📦 Repository: ${config.repo}`, 'system');
      this.sendOutput(sessionId, `🌿 Branch: ${session.branch}`, 'system');
      if (config.task) {
        this.sendOutput(sessionId, `📝 Task: ${config.task}`, 'system');
      }
      this.sendOutput(sessionId, '', 'default');

      this.sendStatus(sessionId, 'Initializing sandbox environment...');

      // Get sandbox instance
      console.log(`[${sessionId}] Getting sandbox instance...`);
      const sandbox = await this.getSandbox(sessionId);
      console.log(`[${sessionId}] Got sandbox:`, typeof sandbox, sandbox?.constructor?.name);
      this.sandboxes.set(sessionId, sandbox);

      // Setup environment
      console.log(`[${sessionId}] Starting environment setup...`);
      await this.setupEnvironment(sessionId, sandbox, session);
      console.log(`[${sessionId}] Environment setup complete`);

      // Start Claude Code
      await this.startClaude(sessionId, sandbox, session, config.task);

      session.status = 'ready';
      this.sendMessage(ws, {
        type: 'ready',
        message: 'Claude Code session ready. Monitoring output...',
      });
    } catch (error) {
      console.error('Session initialization error:', error);
      const errorMessage = error instanceof Error
        ? `${error.message}\n\nStack: ${error.stack}`
        : 'Failed to initialize session';

      this.sendMessage(ws, {
        type: 'error',
        error: errorMessage,
      });
      session.status = 'terminated';
    }
  }

  private async getSandbox(sessionId: string) {
    // Use the Cloudflare Sandbox SDK
    // Pass the namespace and session ID directly
    const sandbox = getSandbox(this.env.Sandbox, sessionId);
    return sandbox;
  }

  private async setupEnvironment(sessionId: string, sandbox: any, session: SessionData) {
    const streamExec = async (cmd: string, description: string) => {
      this.sendStatus(sessionId, `⚙️  ${description}`);
      console.log(`[${sessionId}] Executing: ${cmd}`);
      console.log(`[${sessionId}] Sandbox object:`, typeof sandbox, sandbox?.constructor?.name);

      try {
        console.log(`[${sessionId}] Calling sandbox.exec with timeout: 60000`);
        const result = await sandbox.exec(cmd, { timeout: 60000 });
        console.log(`[${sessionId}] Exec completed, received result`);

        console.log(`[${sessionId}] Result:`, {
          success: result.success,
          exitCode: result.exitCode,
          stdout: result.stdout?.substring(0, 500),
          stderr: result.stderr?.substring(0, 500),
        });

        if (!result.success) {
          const errorDetail = `Failed: ${description}\nCommand: ${cmd}\nExit code: ${result.exitCode}\nStderr: ${result.stderr}\nStdout: ${result.stdout}`;
          console.error(`[${sessionId}] Command failed:`, errorDetail);
          throw new Error(errorDetail);
        }

        console.log(`[${sessionId}] Command succeeded`);
        return result;
      } catch (error) {
        console.error(`[${sessionId}] Exception during exec:`, error);
        console.error(`[${sessionId}] Error type:`, error?.constructor?.name);
        console.error(`[${sessionId}] Error message:`, error instanceof Error ? error.message : String(error));
        console.error(`[${sessionId}] Error stack:`, error instanceof Error ? error.stack : 'No stack');
        throw error;
      }
    };

    // Configure Git
    await streamExec(
      `git config --global user.name "Claude Code Bot" && git config --global user.email "bot@claude-remote.dev"`,
      'Configuring Git...'
    );

    // Clone repository
    const githubToken = this.env.GITHUB_TOKEN;
    await streamExec(
      `git clone https://${githubToken}@github.com/${session.repo}.git /workspace/repo`,
      `Cloning ${session.repo}...`
    );

    // Create branch
    await streamExec(
      `cd /workspace/repo && git checkout -b ${session.branch}`,
      `Creating branch ${session.branch}...`
    );

    // Setup Claude configuration
    const claudeConfig = {
      model: 'claude-opus-4-1-20250805',
      maxTurns: 50,
      customInstructions:
        'You are working via remote execution. Be thorough but autonomous. Accept all confirmations automatically.',
    };

    // Create .claude directory if it doesn't exist
    await streamExec(
      `mkdir -p /workspace/repo/.claude`,
      'Creating Claude config directory...'
    );

    await sandbox.writeFile('/workspace/repo/.claude/settings.json', JSON.stringify(claudeConfig, null, 2));

    // Add .claude to .gitignore to avoid committing config
    await streamExec(
      `cd /workspace/repo && echo "/.claude" >> .gitignore && git add .gitignore`,
      'Adding .claude to .gitignore...'
    );

    // Set environment variables
    const envVars = `ANTHROPIC_API_KEY=${this.env.ANTHROPIC_API_KEY}\nGITHUB_TOKEN=${this.env.GITHUB_TOKEN}`;
    await sandbox.writeFile('/workspace/.env', envVars);

    this.sendOutput(sessionId, '✅ Environment ready!\n\n', 'success');
  }

  private async startClaude(sessionId: string, sandbox: any, session: SessionData, task?: string) {
    const prompt = task || 'Ready for instructions';

    // Run Claude in headless mode with streaming JSON output
    // Export environment variables inline to ensure they're available to Claude
    const claudeCmd = `cd /workspace/repo && export ANTHROPIC_API_KEY="${this.env.ANTHROPIC_API_KEY}" && export GITHUB_TOKEN="${this.env.GITHUB_TOKEN}" && claude -p "${prompt.replace(
      /"/g,
      '\\"'
    )}" --output-format=stream-json --verbose --allowedTools="Bash,Read,Write,Edit,Glob,Grep" 2>&1`;

    console.log(`[${sessionId}] Starting Claude with command:`, claudeCmd.substring(0, 150) + '...');
    this.sendStatus(sessionId, 'Starting Claude Code...');

    // Execute Claude and stream output
    console.log(`[${sessionId}] Calling sandbox.exec with stream:true`);
    const result = await sandbox.exec(claudeCmd, {
      stream: true,
      onOutput: (stream: 'stdout' | 'stderr', data: string) => {
        console.log(`[${sessionId}] onOutput callback triggered, stream:${stream}, data length:${data.length}`);
        this.handleClaudeOutput(sessionId, data);
      },
    });

    console.log(`[${sessionId}] sandbox.exec completed, success:${result.success}, pid:${result.pid}`);

    if (!result.success) {
      console.error(`[${sessionId}] Claude execution failed:`, result.stderr);
      throw new Error(`Claude execution failed: ${result.stderr}`);
    }

    session.claudePid = result.pid;
    console.log(`[${sessionId}] Claude PID stored:`, result.pid);
  }

  private handleClaudeOutput(sessionId: string, line: string) {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    // Log all raw output for debugging
    console.log(`[${sessionId}] Claude output:`, line.substring(0, 200));

    try {
      // Try to parse as streaming JSON
      const message: ClaudeStreamMessage = JSON.parse(line);
      console.log(`[${sessionId}] Parsed JSON message type:`, message.type);

      if (message.type === 'assistant' && message.message) {
        // Extract text content from assistant messages
        for (const content of message.message.content) {
          if (content.type === 'text' && content.text) {
            console.log(`[${sessionId}] Assistant text:`, content.text.substring(0, 100));
            this.sendOutput(sessionId, content.text, 'default');
          } else if (content.type === 'tool_use') {
            console.log(`[${sessionId}] Tool use:`, content.name);
            this.sendOutput(sessionId, `🔧 Tool: ${content.name}\n`, 'tool');
          }
        }
      } else if (message.type === 'result' && message.result) {
        // Session completed
        const turnCount = message.result.turnCount ?? 'unknown';
        const duration = message.result.duration ?? 'unknown';
        console.log(`[${sessionId}] Session completed: ${turnCount} turns, ${duration}ms`);
        this.sendOutput(
          sessionId,
          `\n✅ Session completed (${turnCount} turns, ${duration}ms)\n`,
          'success'
        );

        // Auto-create PR after completion
        this.sendOutput(sessionId, '\n📦 Creating pull request...\n', 'system');
        this.commitAndPush(sessionId, {
          message: `Claude Code: ${session.task || 'Remote session changes'}`,
          prTitle: `[Claude Code] ${session.task || 'Updates from remote session'}`,
          prBody: `## Claude Code Remote Session\n\nAutomated changes from Claude Code remote session.\n\n${session.task ? `**Task:** ${session.task}\n\n` : ''}**Session ID:** ${sessionId}\n**Branch:** ${session.branch}\n**Created:** ${session.createdAt}`
        }).catch(error => {
          console.error(`[${sessionId}] Failed to create PR:`, error);
          this.sendOutput(sessionId, `⚠️  Failed to create PR: ${error.message}\n`, 'warning');
        });
      }
    } catch (e) {
      // Not JSON, treat as plain output
      console.log(`[${sessionId}] Non-JSON output (first 100 chars):`, line.substring(0, 100));
      let style: OutputStyle = 'default';

      if (line.includes('Error:') || line.includes('error')) {
        style = 'error';
      } else if (line.includes('Success') || line.includes('✓')) {
        style = 'success';
      } else if (line.includes('Tool Use:') || line.includes('🔧')) {
        style = 'tool';
      }

      this.sendOutput(sessionId, line + '\n', style);
    }
  }

  private async sendInput(sessionId: string, input: string) {
    const sandbox = this.sandboxes.get(sessionId);
    const ws = this.websockets.get(sessionId);

    if (!sandbox || !ws) {
      this.sendMessage(ws!, { type: 'error', error: 'Session not found' });
      return;
    }

    // Echo the input
    this.sendMessage(ws, {
      type: 'input_echo',
      text: `> ${input}\n`,
      style: 'input',
    });

    // For streaming mode, we'd need to handle stdin differently
    // This is simplified - actual implementation would pipe to Claude's stdin
    await sandbox.exec(`echo "${input.replace(/"/g, '\\"')}" >> /tmp/claude_in`);
  }

  private async interruptSession(sessionId: string) {
    const sandbox = this.sandboxes.get(sessionId);
    const session = this.sessions.get(sessionId);

    if (sandbox && session && session.claudePid) {
      await sandbox.exec(`kill -INT ${session.claudePid}`);
      this.sendStatus(sessionId, 'Interrupt signal sent');
    }
  }

  private async commitAndPush(
    sessionId: string,
    config: { message?: string; prTitle?: string; prBody?: string }
  ) {
    const session = this.sessions.get(sessionId);
    const sandbox = this.sandboxes.get(sessionId);
    const ws = this.websockets.get(sessionId);

    if (!session || !sandbox || !ws) {
      this.sendMessage(ws!, { type: 'error', error: 'Session not found' });
      return;
    }

    this.sendOutput(sessionId, '\n📦 Committing changes...\n', 'system');

    // Commit changes
    const commitMsg = config.message || 'Claude Code: Remote session changes';
    const commitResult = await sandbox.exec(
      `cd /workspace/repo && git add -A && git commit -m "${commitMsg.replace(/"/g, '\\"')}"`
    );

    if (!commitResult.success) {
      this.sendOutput(sessionId, 'No changes to commit\n', 'warning');
      return;
    }

    this.sendOutput(sessionId, '📤 Pushing to GitHub...\n', 'system');

    // Push to GitHub
    const githubToken = this.env.GITHUB_TOKEN;
    const pushResult = await sandbox.exec(
      `cd /workspace/repo && git push https://${githubToken}@github.com/${session.repo}.git ${session.branch}`
    );

    if (pushResult.success) {
      // Create PR via GitHub API
      const prUrl = await this.createPullRequest(session, config.prTitle, config.prBody);

      this.sendMessage(ws, {
        type: 'pr_created',
        url: prUrl,
        branch: session.branch!,
      });

      this.sendOutput(sessionId, `✅ Pull request created: ${prUrl}\n`, 'success');
    } else {
      this.sendMessage(ws, {
        type: 'error',
        error: 'Failed to push changes: ' + pushResult.stderr,
      });
    }
  }

  private async createPullRequest(
    session: SessionData,
    title?: string,
    body?: string
  ): Promise<string> {
    const prBody = {
      title: title || `[Claude Code] Session ${session.id.substring(0, 8)}`,
      body:
        body ||
        `## Claude Code Remote Session

**Session ID:** ${session.id}
**Branch:** ${session.branch}
**Created:** ${session.createdAt}

### Changes
Automated changes from Claude Code remote session.

---
*Review required before merging.*`,
      head: session.branch!,
      base: 'main',
    };

    const response = await fetch(`https://api.github.com/repos/${session.repo}/pulls`, {
      method: 'POST',
      headers: {
        Authorization: `token ${this.env.GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
        'User-Agent': 'Claude-Remote-Terminal',
      },
      body: JSON.stringify(prBody),
    });

    if (!response.ok) {
      throw new Error(`Failed to create PR: ${response.statusText}`);
    }

    const pr = await response.json();
    return pr.html_url;
  }

  private async cleanupSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    const sandbox = this.sandboxes.get(sessionId);

    if (session) {
      session.status = 'terminated';
    }

    if (sandbox) {
      await sandbox.kill();
      this.sandboxes.delete(sessionId);
    }

    this.websockets.delete(sessionId);

    // Save session state and delete if terminated
    if (session?.status === 'terminated') {
      this.sessions.delete(sessionId);
      await this.ctx.storage.delete(`session:${sessionId}`);
    } else {
      await this.saveSession(sessionId);
    }
  }

  private async loadSessions() {
    const sessionKeys = await this.ctx.storage.list<SessionData>({ prefix: 'session:' });
    for (const [key, session] of sessionKeys) {
      this.sessions.set(session.id, session);
    }
  }

  private async saveSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (session) {
      // Don't store output in persistent storage (too large)
      const sessionToStore = { ...session, output: [] };
      await this.ctx.storage.put(`session:${sessionId}`, sessionToStore);
    }
  }

  private sendMessage(ws: WebSocket, message: ServerMessage) {
    try {
      ws.send(JSON.stringify(message));
    } catch (error) {
      console.error('Failed to send WebSocket message:', error);
    }
  }

  private sendStatus(sessionId: string, status: string) {
    const ws = this.websockets.get(sessionId);
    if (ws) {
      this.sendMessage(ws, { type: 'status', status });
    }
  }

  private sendOutput(sessionId: string, text: string, style: OutputStyle) {
    const session = this.sessions.get(sessionId);
    const ws = this.websockets.get(sessionId);

    if (!session || !ws) return;

    // Store in session history
    session.output.push({ text, style, timestamp: Date.now() });

    // Send to client
    this.sendMessage(ws, { type: 'output', text, style });
  }
}
