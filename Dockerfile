# Dockerfile for Cloudflare Sandbox environment
# This defines the container image used for Claude Code execution

FROM docker.io/cloudflare/sandbox:0.4.3

# Install Node.js and npm via nodesource
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

# Create workspace directory
RUN mkdir -p /workspace

# Install Claude Code CLI globally
RUN npm install -g @anthropic-ai/claude-code

# Configure git defaults (git is already installed in the base image)
RUN git config --global init.defaultBranch main
RUN git config --global safe.directory '*'

# Set environment variables
ENV NODE_ENV=production
ENV WORKSPACE=/workspace

# Preserve the base image's startup command
# The base image runs ./startup.sh which starts the control plane services
CMD ["./startup.sh"]
