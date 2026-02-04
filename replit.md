# EspionageDragonLLM

## Overview

EspionageDragonLLM is an AI-powered security testing framework designed for penetration testing and vulnerability assessment. The project combines cipher detection capabilities with polymorphic attack pattern generation, leveraging LLM (Claude AI) for intelligent payload creation.

Key capabilities:
- Cipher detection (Base64, Hex, ROT13, Caesar, MD5, SHA-1, SHA-256, JWT)
- 8 randomized, auto-mutating attack vectors for security testing
- Web exploitation testing (SQL injection, XSS, LFI, SSRF, XXE, RCE, IDOR)
- 5-phase automated attack pipeline
- Interactive dashboard with real-time visualization

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### CLI Architecture
- **Entry Point**: `bin/espdragon.ts` - TypeScript CLI executable using tsx loader
- **Runtime**: Node.js with TypeScript (no compilation step, uses tsx for direct execution)
- **Command Pattern**: Flag-based CLI with support for `--scan`, `--confirm`, `--poc-name` options

### Data Storage
- **Local File Storage**: Results stored in `.espdragon/results/` directory
- **History Tracking**: JSON-based history at `.espdragon/history.json`
- **No Database**: Uses filesystem for persistence (simple, portable approach)

### Security Model
- **Explicit Authorization Required**: Scans need either `--confirm` flag or `ESPDRAGON_AUTHORIZED="yes"` environment variable
- **Non-Destructive by Default**: Evidence/PoC generation creates safe reproduction artifacts without actual exploitation

### LLM Integration
- **Ollama Integration**: Uses local Ollama for LLM prompt mode
- **Claude AI**: Powers adaptive payload generation for context-aware exploit creation

### Design Decisions
- **TypeScript + tsx**: Chosen for type safety while maintaining script-like execution without build step
- **Shebang with tsx loader**: `#!/usr/bin/env -S node --no-warnings --loader tsx` enables direct CLI execution
- **Color-coded Output**: ANSI escape codes for terminal UI (red, cyan, grey formatting)

## External Dependencies

### Runtime Dependencies
- **Node.js 3.8+**: Core runtime environment
- **tsx**: TypeScript execution without compilation
- **Ollama**: Local LLM inference engine for prompt mode

### External Services
- **Claude AI (Anthropic)**: LLM-powered payload generation (requires API access)
- **DNS Resolution**: Uses Node.js `dns/promises` for target reconnaissance

### System Requirements
- Network access for scanning targets
- File system access for results storage
- Optional: Ollama installation for local LLM features