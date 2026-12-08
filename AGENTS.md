# Shekinah Remote

TanStack Start + Capacitor remote operator application for Shekinah presentation control.

## Architecture

- `src/router.tsx` - TanStack Router factory (`getRouter`)
- `src/routes/__root.tsx` - Root document shell, global styles, and session/Capacitor initialization
- `src/routes/` - File-based TanStack Start routes (`index.tsx` pairing, `remote.tsx` control surface)
- `src/features/` - Domain-organized feature modules (`pairing/`, `remote/`)
- `src/components/ui/` - Reusable UI primitives (`Icon`, `BrandLogo`, `Toast`)
- `src/lib/capacitor.ts` - Capacitor native runtime bridge (StatusBar, SplashScreen, Haptics, App lifecycle)
- `src/data/` & `src/types/` - Shared domain types and mock service data
- `src/styles/` - Layered Tailwind CSS v4 tokens, base rules, and feature stylesheets
- `capacitor.config.ts` - Capacitor native shell configuration (`webDir: 'dist/client'`)
- `vite.config.ts` - Vite + TanStack Start (SPA mode) + Tailwind CSS v4 + React plugin configuration

## Scripts

- `npm run dev` - Start the Vite + TanStack Start development server
- `npm run build` - Build the static SPA bundle for web and Capacitor
- `npm run typecheck` - Run TypeScript checks (`tsc --noEmit`)
- `npm run format` - Format code with `oxfmt`
- `npm run cap:sync` - Build and sync web assets to Capacitor native platforms
