#!/bin/bash

set -e

echo "╔════════════════════════════════════════════════════════════╗"
echo "║    🤖 Autonomous Coding Agent - Installation Script        ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""

# Check for Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version 18+ is required. Current version: $(node -v)"
    exit 1
fi

echo "✓ Node.js $(node -v) detected"

# Check for npm
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed."
    exit 1
fi

echo "✓ npm $(npm -v) detected"

# Install Node.js dependencies
echo ""
echo "📦 Installing Node.js dependencies..."
npm install

# Check for Python (optional, for Python code execution)
if command -v python3 &> /dev/null; then
    echo "✓ Python3 $(python3 --version | cut -d' ' -f2) detected"
else
    echo "⚠ Python3 not found (optional - needed for Python code execution)"
fi

# Check for curl
if command -v curl &> /dev/null; then
    echo "✓ curl detected"
else
    echo "⚠ curl not found (optional - needed for HTTP requests)"
fi

# Check for wget
if command -v wget &> /dev/null; then
    echo "✓ wget detected"
else
    echo "⚠ wget not found (optional)"
fi

# Setup database (if DATABASE_URL is set)
echo ""
if [ -n "$DATABASE_URL" ]; then
    echo "🗄️  Setting up database..."
    npm run db:push
    echo "✓ Database schema pushed"
else
    echo "⚠ DATABASE_URL not set - skipping database setup"
    echo "  Run 'npm run db:push' after setting DATABASE_URL"
fi

# Create .env file template if it doesn't exist
if [ ! -f .env ]; then
    echo ""
    echo "📝 Creating .env template..."
    cat > .env << 'EOF'
# Local LLM Configuration
# Supports any OpenAI-compatible API (Ollama, LM Studio, etc.)
LLM_API_URL=http://localhost:11434/v1/chat/completions
MODEL_NAME=replit-code-v1-3b

# Database (auto-configured on Replit)
# DATABASE_URL=postgresql://user:pass@host:5432/db
EOF
    echo "✓ Created .env template"
fi

echo ""
echo "╔════════════════════════════════════════════════════════════╗"
echo "║    ✅ Installation Complete!                               ║"
echo "╠════════════════════════════════════════════════════════════╣"
echo "║                                                            ║"
echo "║  Usage:                                                    ║"
echo "║                                                            ║"
echo "║  Web Dashboard:                                            ║"
echo "║    npm run dev                                             ║"
echo "║                                                            ║"
echo "║  CLI Interactive Mode:                                     ║"
echo "║    npx tsx server/agent.ts                                 ║"
echo "║                                                            ║"
echo "║  CLI Single Command:                                       ║"
echo "║    npx tsx server/agent.ts \"!ls -la\"                       ║"
echo "║    npx tsx server/agent.ts \"write hello world script\"      ║"
echo "║                                                            ║"
echo "║  For full LLM support, run a local model server:           ║"
echo "║    ollama run replit-code-v1-3b                            ║"
echo "║                                                            ║"
echo "╚════════════════════════════════════════════════════════════╝"
