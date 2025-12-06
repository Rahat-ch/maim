# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start dev server at localhost:3000
npm run build    # Production build
npm run lint     # ESLint check
```

## Stack

- Next.js 16 with App Router
- React 19
- TypeScript (strict mode)
- Tailwind CSS 4 (via @tailwindcss/postcss)
- ESLint 9 flat config with next/core-web-vitals + next/typescript

## Architecture

- `app/` - App Router pages and layouts
- `@/*` path alias maps to project root
