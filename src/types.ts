// Type definitions for the application

export interface Env {
  CLAUDE_SESSIONS: DurableObjectNamespace;
  Sandbox: DurableObjectNamespace; // Sandbox container creates a DO namespace
  ALLOWED_REPOS: string;
  ANTHROPIC_API_KEY: string;
  GITHUB_TOKEN: string;
}

export interface SessionData {
  id: string;
  repo: string | null;
  branch: string | null;
  task?: string;
  status: 'initializing' | 'setting_up' | 'ready' | 'running' | 'terminated';
  output: OutputLine[];
  claudePid?: number;
  createdAt: string;
  lastActivity: string;
}

export interface OutputLine {
  text: string;
  style: OutputStyle;
  timestamp: number;
}

export type OutputStyle = 'default' | 'system' | 'input' | 'error' | 'success' | 'tool' | 'prompt' | 'warning';

// WebSocket message types
export type ClientMessage =
  | { type: 'init'; repo: string; branch?: string; task?: string }
  | { type: 'input'; text: string }
  | { type: 'interrupt' }
  | { type: 'commit'; message?: string; prTitle?: string; prBody?: string };

export type ServerMessage =
  | { type: 'session_created'; sessionId: string; timestamp: string }
  | { type: 'status'; status: string }
  | { type: 'output'; text: string; style: OutputStyle }
  | { type: 'input_echo'; text: string; style: OutputStyle }
  | { type: 'ready'; message: string }
  | { type: 'error'; error: string }
  | { type: 'pr_created'; url: string; branch: string }
  | { type: 'claude_response'; response: ClaudeStreamMessage };

export interface ClaudeStreamMessage {
  type: 'init' | 'user' | 'assistant' | 'result';
  message?: {
    role: string;
    content: Array<{
      type: string;
      text?: string;
      name?: string;
      input?: any;
    }>;
  };
  result?: {
    sessionId: string;
    cost?: number;
    duration?: number;
    turnCount?: number;
  };
}

export interface SandboxExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  success: boolean;
  pid?: number;
}
