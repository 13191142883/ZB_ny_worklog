# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

team-worklog: Energy department work log management system as a WeChat Mini Program. Monorepo with three packages.

## Tech Stack

- **Mini Program (miniapp/)**: UniApp + Vue 3 + TypeScript + Pinia, compiles to WeChat Mini Program
- **Backend (server/)**: Fastify + TypeScript + better-sqlite3 (SQLite)
- **Shared (shared/)**: TypeScript type definitions shared between frontend and backend
- **AI**: Multi-provider LLM client (DeepSeek/Qwen/Ollama/OpenAI/Anthropic/custom), all using OpenAI-compatible format except Anthropic

## Commands

```bash
# Install all dependencies
npm run install:all

# Backend
cd server && npm run dev          # Start dev server (tsx watch, port 3000)
cd server && npm run build        # Build for production (tsc → dist/)

# Mini Program
cd miniapp && npm run dev:mp-weixin    # Dev mode → dist/dev/mp-weixin/
cd miniapp && npm run build:mp-weixin  # Production build → dist/build/mp-weixin/
# Open output directory in WeChat DevTools to preview
```

## Architecture

### Backend Pattern
Handlers register routes on the Fastify instance: `server/src/handlers/xxx.handler.ts`. This mirrors an existing Electron main-process handler pattern the team is familiar with.

API routes: `/api/auth/*`, `/api/users/*`, `/api/projects/*`, `/api/plans/*`, `/api/logs/*`, `/api/review/*`, `/api/ai/*`, `/api/config/*`

### Frontend Pattern
Pinia stores (`miniapp/src/stores/`) use `ref`/`computed` pattern. Pages live in `miniapp/src/pages/<name>/index.vue`. API calls go through `miniapp/src/api/request.ts` which wraps `uni.request` with automatic JWT injection.

### Database
SQLite with 7 tables: `users`, `projects`, `week_plans`, `plan_items`, `daily_logs`, `llm_config`, `prompts`. Schema defined in `server/src/db/schema.ts`. Migration in `server/src/db/migrate.ts` (auto-create if not exists).

### LLM Integration
- `server/src/llm/llm_client.ts` — unified `callLLM()` reads active config from `llm_config` table, routes to correct provider format
- `server/src/llm/providers.ts` — default configs for 6 providers
- Prompts stored in `prompts` table with `{{variable}}` template syntax (e.g., `{{project_list}}`, `{{week_plan}}`, `{{user_name}}`), dynamically injected at call time
- WeChat Mini Programs cannot call LLM APIs directly; all AI calls must go through the Fastify backend

### Auth
JWT + bcrypt. Users register with `status=pending`, admin approves. User types: `member` (tabBar: today/week/projects) and `admin` (tabBar: approval/team/projects).

## Key Design Decisions

- LLM config and prompts are stored in the database (not config files) so admins can modify them from the Mini Program UI without redeployment
- The LLM client is a TypeScript port of an existing Python `llm_client.py` pattern from a sibling project (`procurement-analyzer`)
- Voice input uses WeChat native `wx.startRecord`/`wx.stopRecord` APIs, with speech-to-text before AI parsing

## Deployment

```bash
# Initialize admin account
cd server && npx tsx scripts/seed-admin.ts [phone] [password] [name]

# Production build & deploy (uses PM2)
./deploy.sh

# PM2 config: ecosystem.config.cjs
```

- Backend serves on port 3000, configure WeChat Mini Program server domain (HTTPS required)
- Mini Program build output at `miniapp/dist/build/mp-weixin/`, import into WeChat DevTools
- Environment variables: see `server/.env.example`
