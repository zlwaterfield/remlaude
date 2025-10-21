export function generateTerminalUI(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Claude Code Terminal</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'SF Mono', Monaco, 'Cascadia Code', 'Courier New', monospace;
      background: #0a0e27;
      color: #e4e4e7;
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .header {
      display: none; /* Hidden for mobile-friendly UI */
    }

    .tabs {
      display: flex;
      background: #1e293b;
      border-bottom: 1px solid #334155;
      overflow-x: auto;
      flex-shrink: 0;
    }

    .tabs::-webkit-scrollbar {
      height: 6px;
    }

    .tabs::-webkit-scrollbar-track {
      background: #1e293b;
    }

    .tabs::-webkit-scrollbar-thumb {
      background: #475569;
      border-radius: 3px;
    }

    .tab {
      padding: 8px 12px;
      cursor: pointer;
      border-right: 1px solid #334155;
      display: flex;
      align-items: center;
      gap: 6px;
      white-space: nowrap;
      transition: background 0.2s;
      user-select: none;
      font-size: 12px;
    }

    .tab:hover {
      background: #334155;
    }

    .tab.active {
      background: #0a0e27;
      color: #22d3ee;
      border-bottom: 2px solid #22d3ee;
    }

    .tab .close {
      margin-left: 4px;
      cursor: pointer;
      opacity: 0.6;
      font-size: 14px;
      line-height: 1;
    }

    .tab .close:hover {
      opacity: 1;
      color: #ef4444;
    }

    .tab.add-new {
      background: transparent;
      color: #64748b;
      font-weight: bold;
      font-size: 14px;
    }

    .tab.add-new:hover {
      color: #22d3ee;
    }

    .terminals {
      flex: 1;
      position: relative;
      overflow: hidden;
      min-height: 0;
    }

    .terminal {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      display: none;
      flex-direction: column;
    }

    .terminal.active {
      display: flex;
    }

    .terminal-output {
      flex: 1;
      overflow-y: auto;
      padding: 12px;
      font-size: 13px;
      line-height: 1.5;
      min-height: 0;
    }

    .terminal-output::-webkit-scrollbar {
      width: 10px;
    }

    .terminal-output::-webkit-scrollbar-track {
      background: #1e293b;
    }

    .terminal-output::-webkit-scrollbar-thumb {
      background: #475569;
      border-radius: 5px;
    }

    .output-line {
      margin: 2px 0;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .output-line.system {
      color: #64748b;
    }

    .output-line.input {
      color: #22d3ee;
      font-weight: 500;
    }

    .output-line.error {
      color: #ef4444;
      background: rgba(239, 68, 68, 0.1);
      padding: 2px 4px;
      border-left: 3px solid #ef4444;
    }

    .output-line.success {
      color: #10b981;
    }

    .output-line.tool {
      color: #f59e0b;
      background: rgba(245, 158, 11, 0.1);
      padding: 2px 4px;
      border-radius: 3px;
    }

    .output-line.prompt {
      color: #a78bfa;
    }

    .output-line.warning {
      color: #f59e0b;
    }

    .terminal-input-area {
      background: #1e293b;
      border-top: 1px solid #334155;
      padding: 10px 12px;
      display: flex;
      gap: 8px;
      flex-shrink: 0;
    }

    .terminal-input {
      flex: 1;
      background: #0a0e27;
      border: 1px solid #334155;
      color: #e4e4e7;
      padding: 8px;
      font-family: inherit;
      font-size: 13px;
      border-radius: 4px;
    }

    .terminal-input:focus {
      outline: none;
      border-color: #22d3ee;
      box-shadow: 0 0 0 2px rgba(34, 211, 238, 0.1);
    }

    .terminal-input:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .btn {
      padding: 8px 14px;
      background: #22d3ee;
      color: #0a0e27;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-weight: 600;
      transition: all 0.2s;
      font-size: 12px;
      white-space: nowrap;
    }

    .btn:hover {
      background: #06b6d4;
      transform: translateY(-1px);
    }

    .btn:active {
      transform: translateY(0);
    }

    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
      transform: none;
    }

    .btn.secondary {
      background: #475569;
      color: #e4e4e7;
    }

    .btn.secondary:hover {
      background: #334155;
    }

    .btn.danger {
      background: #ef4444;
      color: white;
    }

    .btn.danger:hover {
      background: #dc2626;
    }

    .btn-sm {
      padding: 6px 12px;
      font-size: 11px;
    }

    .init-dialog {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: #1e293b;
      padding: 30px;
      border-radius: 8px;
      border: 1px solid #334155;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      z-index: 1000;
      min-width: 400px;
      max-width: 90vw;
    }

    .init-dialog h3 {
      margin-bottom: 20px;
      color: #22d3ee;
      font-size: 20px;
    }

    .form-group {
      margin-bottom: 15px;
    }

    .form-group label {
      display: block;
      margin-bottom: 5px;
      color: #94a3b8;
      font-size: 14px;
      font-weight: 500;
    }

    .form-group select,
    .form-group input,
    .form-group textarea {
      width: 100%;
      padding: 8px 12px;
      background: #0a0e27;
      border: 1px solid #334155;
      color: #e4e4e7;
      border-radius: 4px;
      font-family: inherit;
      font-size: 14px;
    }

    .form-group select:focus,
    .form-group input:focus,
    .form-group textarea:focus {
      outline: none;
      border-color: #22d3ee;
      box-shadow: 0 0 0 2px rgba(34, 211, 238, 0.1);
    }

    .form-group textarea {
      resize: vertical;
      min-height: 80px;
    }

    .dialog-buttons {
      display: flex;
      gap: 10px;
      margin-top: 20px;
    }

    .status-bar {
      background: #1e293b;
      padding: 6px 20px;
      border-top: 1px solid #334155;
      font-size: 12px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
      flex-shrink: 0;
    }

    .status-indicator {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      margin-right: 5px;
    }

    .status-indicator.connected {
      background: #10b981;
      box-shadow: 0 0 8px rgba(16, 185, 129, 0.5);
    }

    .status-indicator.disconnected {
      background: #ef4444;
    }

    .status-indicator.connecting {
      background: #f59e0b;
      animation: pulse 1s infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }

    .overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.7);
      z-index: 999;
    }

    @media (max-width: 768px) {
      .terminal-output {
        padding: 10px;
        font-size: 12px;
      }

      .init-dialog {
        min-width: 90%;
        margin: 20px;
        padding: 20px;
      }

      .terminal-input-area {
        flex-wrap: wrap;
      }

      .btn {
        flex: 1;
        min-width: 80px;
      }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>Claude Code Terminal</h1>
    <span class="spacer"></span>
    <button class="btn btn-sm" onclick="showNewSessionDialog()">+ New Session</button>
  </div>

  <div class="tabs" id="tabs">
    <div class="tab add-new" onclick="showNewSessionDialog()">+</div>
  </div>

  <div class="terminals" id="terminals"></div>

  <div class="status-bar">
    <div>
      <span class="status-indicator disconnected" id="status-indicator"></span>
      <span id="status-text">Disconnected</span>
    </div>
    <div id="session-info"></div>
  </div>

  <script>
    class TerminalSession {
      constructor(id, repo, branch, task) {
        this.id = id;
        this.repo = repo;
        this.branch = branch;
        this.task = task;
        this.ws = null;
        this.output = [];
        this.history = [];
        this.historyIndex = -1;
        this.connected = false;
        this.sessionId = null;
        this.element = this.createElement();
        this.outputElement = this.element.querySelector('.terminal-output');
        this.inputElement = this.element.querySelector('.terminal-input');
        this.tabElement = this.createTab();
      }

      createElement() {
        const div = document.createElement('div');
        div.className = 'terminal';
        div.id = 'terminal-' + this.id;
        div.innerHTML = \`
          <div class="terminal-output"></div>
          <div class="terminal-input-area">
            <input type="text" class="terminal-input" placeholder="Type additional instructions for Claude..." disabled>
            <button class="btn btn-sm" onclick="sessions['\${this.id}'].sendInput()" disabled>Send</button>
            <button class="btn btn-sm secondary" onclick="sessions['\${this.id}'].interrupt()">Interrupt</button>
            <button class="btn btn-sm danger" onclick="sessions['\${this.id}'].commitAndPush()">Commit & PR</button>
          </div>
        \`;

        const input = div.querySelector('.terminal-input');
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !input.disabled) {
            this.sendInput();
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            this.navigateHistory(-1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            this.navigateHistory(1);
          }
        });

        return div;
      }

      createTab() {
        const tab = document.createElement('div');
        tab.className = 'tab';
        tab.id = 'tab-' + this.id;

        const repoName = this.repo.split('/')[1] || this.repo;
        tab.innerHTML = \`
          <span>\${repoName}</span>
          <span class="close" onclick="event.stopPropagation(); closeSession('\${this.id}')">&times;</span>
        \`;
        tab.onclick = () => this.activate();
        return tab;
      }

      connect() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        this.ws = new WebSocket(\`\${protocol}//\${window.location.host}/ws\`);

        updateConnectionStatus('connecting');

        this.ws.onopen = () => {
          this.connected = true;
          updateConnectionStatus('connected');
          this.appendOutput('🔌 Connected to Claude Code server', 'system');

          // Initialize session
          this.ws.send(JSON.stringify({
            type: 'init',
            repo: this.repo,
            branch: this.branch,
            task: this.task
          }));
        };

        this.ws.onmessage = (event) => {
          const message = JSON.parse(event.data);
          this.handleMessage(message);
        };

        this.ws.onerror = (error) => {
          this.appendOutput('❌ Connection error', 'error');
          console.error('WebSocket error:', error);
        };

        this.ws.onclose = () => {
          this.connected = false;
          updateConnectionStatus('disconnected');
          this.appendOutput('⚠️  Disconnected from server', 'warning');
          this.inputElement.disabled = true;
          this.element.querySelectorAll('button')[0].disabled = true;
        };
      }

      handleMessage(message) {
        switch (message.type) {
          case 'session_created':
            this.sessionId = message.sessionId;
            document.getElementById('session-info').textContent =
              \`Session: \${message.sessionId.substring(0, 8)}...\`;
            break;

          case 'output':
            this.appendOutput(message.text, message.style);
            break;

          case 'input_echo':
            this.appendOutput(message.text, 'input');
            break;

          case 'status':
            this.appendOutput(message.status, 'system');
            break;

          case 'ready':
            this.appendOutput('\\n' + message.message, 'success');
            this.inputElement.disabled = false;
            this.element.querySelectorAll('button')[0].disabled = false;
            this.inputElement.focus();
            break;

          case 'error':
            this.appendOutput('❌ Error: ' + message.error, 'error');
            break;

          case 'pr_created':
            this.appendOutput(\`\\n✅ Pull Request created!\\n\`, 'success');
            const link = document.createElement('a');
            link.href = message.url;
            link.target = '_blank';
            link.textContent = '🔗 Open PR →';
            link.style.color = '#22d3ee';
            link.style.textDecoration = 'underline';
            link.style.cursor = 'pointer';
            this.outputElement.appendChild(link);
            this.outputElement.appendChild(document.createTextNode('\\n\\n'));
            this.outputElement.scrollTop = this.outputElement.scrollHeight;

            // Auto-close tab after 3 seconds when PR is created
            setTimeout(() => {
              if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                this.ws.close();
              }
              closeSession(this.sessionId);
            }, 3000);
            break;
        }
      }

      appendOutput(text, style = 'default') {
        const line = document.createElement('div');
        line.className = 'output-line ' + style;
        line.textContent = text;
        this.outputElement.appendChild(line);
        this.outputElement.scrollTop = this.outputElement.scrollHeight;

        this.output.push({ text, style, timestamp: Date.now() });
      }

      sendInput() {
        const input = this.inputElement.value.trim();
        if (!input || !this.connected) return;

        this.ws.send(JSON.stringify({
          type: 'input',
          text: input
        }));

        this.history.push(input);
        this.historyIndex = this.history.length;
        this.inputElement.value = '';
      }

      navigateHistory(direction) {
        const newIndex = this.historyIndex + direction;
        if (newIndex >= 0 && newIndex < this.history.length) {
          this.historyIndex = newIndex;
          this.inputElement.value = this.history[newIndex];
        } else if (newIndex >= this.history.length) {
          this.historyIndex = this.history.length;
          this.inputElement.value = '';
        }
      }

      interrupt() {
        if (!this.connected) return;

        this.ws.send(JSON.stringify({
          type: 'interrupt'
        }));

        this.appendOutput('⚠️  Sending interrupt signal...', 'system');
      }

      async commitAndPush() {
        if (!this.connected) return;

        const message = prompt('Commit message:', 'Claude Code: Session changes');
        if (!message) return;

        const prTitle = prompt('PR title:', message);
        if (!prTitle) return;

        const prBody = prompt('PR description (optional):', '');

        this.ws.send(JSON.stringify({
          type: 'commit',
          message,
          prTitle,
          prBody
        }));
      }

      activate() {
        // Deactivate all tabs and terminals
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.terminal').forEach(t => t.classList.remove('active'));

        // Activate this session
        this.tabElement.classList.add('active');
        this.element.classList.add('active');

        if (this.connected && !this.inputElement.disabled) {
          this.inputElement.focus();
        }

        // Update session info
        if (this.sessionId) {
          document.getElementById('session-info').textContent =
            \`Session: \${this.sessionId.substring(0, 8)}...\`;
        }
      }

      close() {
        if (this.ws) {
          this.ws.close();
        }
        this.element.remove();
        this.tabElement.remove();
      }
    }

    // Global session management
    const sessions = {};
    let activeSessionId = null;

    function showNewSessionDialog() {
      // Create overlay
      const overlay = document.createElement('div');
      overlay.className = 'overlay';
      overlay.onclick = () => {
        overlay.remove();
        document.querySelector('.init-dialog')?.remove();
      };
      document.body.appendChild(overlay);

      // Get available repos
      fetch('/api/repos')
        .then(r => r.json())
        .then(data => {
          const dialog = document.createElement('div');
          dialog.className = 'init-dialog';
          dialog.innerHTML = \`
            <h3>🚀 New Claude Code Session</h3>
            <div class="form-group">
              <label>Repository *</label>
              <select id="new-repo">
                <option value="">Select repository...</option>
                \${data.repos.map(r => \`<option value="\${r}">\${r}</option>\`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Branch Name (optional)</label>
              <input type="text" id="new-branch" placeholder="claude-feature-\${Date.now()}">
              <small style="color: #64748b; font-size: 12px;">Leave empty for auto-generated name</small>
            </div>
            <div class="form-group">
              <label>Initial Task *</label>
              <textarea id="new-task" placeholder="Describe what you want Claude to do..."></textarea>
            </div>
            <div class="dialog-buttons">
              <button class="btn" onclick="createNewSession()">Create Session</button>
              <button class="btn secondary" onclick="closeDialog()">Cancel</button>
            </div>
          \`;
          document.body.appendChild(dialog);

          document.getElementById('new-repo').focus();
        })
        .catch(error => {
          alert('Failed to load repositories: ' + error.message);
          overlay.remove();
        });
    }

    function closeDialog() {
      document.querySelector('.overlay')?.remove();
      document.querySelector('.init-dialog')?.remove();
    }

    function createSession(sessionId, repo, task, branch = '') {
      const session = new TerminalSession(sessionId, repo, branch, task);

      sessions[sessionId] = session;

      // Add to UI
      document.getElementById('terminals').appendChild(session.element);
      const addNewTab = document.querySelector('.tab.add-new');
      addNewTab.parentElement.insertBefore(session.tabElement, addNewTab);

      // Connect and activate
      session.connect();
      session.activate();
      activeSessionId = sessionId;

      return session;
    }

    function createNewSession() {
      const repo = document.getElementById('new-repo').value;
      const branch = document.getElementById('new-branch').value;
      const task = document.getElementById('new-task').value;

      if (!repo) {
        alert('Please select a repository');
        return;
      }

      if (!task) {
        alert('Please describe the task for Claude');
        return;
      }

      const sessionId = 'session-' + Date.now();
      createSession(sessionId, repo, task, branch);

      // Close dialog
      closeDialog();
    }

    function closeSession(id) {
      if (confirm('Close this session? Connection will be terminated.')) {
        if (sessions[id]) {
          sessions[id].close();
          delete sessions[id];

          // Activate another session if available
          const remainingSessions = Object.keys(sessions);
          if (remainingSessions.length > 0) {
            sessions[remainingSessions[0]].activate();
            activeSessionId = remainingSessions[0];
          } else {
            document.getElementById('session-info').textContent = '';
          }
        }
      }
    }

    function updateConnectionStatus(status) {
      const indicator = document.getElementById('status-indicator');
      const text = document.getElementById('status-text');

      indicator.className = 'status-indicator ' + status;
      text.textContent = status.charAt(0).toUpperCase() + status.slice(1);
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      // Ctrl/Cmd + T: New session
      if ((e.ctrlKey || e.metaKey) && e.key === 't') {
        e.preventDefault();
        showNewSessionDialog();
      }

      // Ctrl/Cmd + W: Close current session
      if ((e.ctrlKey || e.metaKey) && e.key === 'w' && activeSessionId) {
        e.preventDefault();
        closeSession(activeSessionId);
      }

      // Ctrl/Cmd + [1-9]: Switch to tab N
      if ((e.ctrlKey || e.metaKey) && e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        const sessionIds = Object.keys(sessions);
        const index = parseInt(e.key) - 1;
        if (index < sessionIds.length) {
          sessions[sessionIds[index]].activate();
          activeSessionId = sessionIds[index];
        }
      }
    });

    // Show welcome message on load
    window.addEventListener('load', async () => {
      // Load existing sessions from server
      try {
        const response = await fetch('/api/sessions');
        const data = await response.json();

        if (data.sessions && data.sessions.length > 0) {
          // Reconnect to existing sessions
          for (const session of data.sessions) {
            createSession(session.id, session.repo, session.task);
          }
        }
      } catch (error) {
        console.error('Failed to load sessions:', error);
      }

      setTimeout(() => {
        if (Object.keys(sessions).length === 0) {
          showNewSessionDialog();
        }
      }, 500);
    });
  </script>
</body>
</html>`;
}
