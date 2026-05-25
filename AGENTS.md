# AGENTS.md

## Scope
- This file applies to `wy-crm/**`.
- Stack: Vite, React 19, TanStack Router, TanStack Query, Zustand, shadcn/ui (Tailwind + Radix), Clerk, TypeScript.

## Purpose
Internal admin dashboard for managing users, partners, events (workshops + retreats), instructors, locations, and orders. Talks directly to `wy-backend`.

## Project Structure
- Routes: `src/routes/` (file-based via TanStack Router)
- Feature modules: `src/features/<feature>/` — colocate components, hooks, and types per feature
- API client: `src/services/api.ts` — single axios instance, all backend calls go here
- Auth state: `src/stores/auth-store.ts` (Zustand) — stores `accessToken`; injected into every request by the interceptor in `api.ts`
- Shared UI: `src/components/ui/*` (shadcn/ui), `src/components/data-table/`, `src/components/layout/`
- Types: `src/types/` — aligned with backend Pydantic schemas

## Routing
- TanStack Router uses file-based routing; `src/routeTree.gen.ts` is **auto-generated** — never edit it manually.
- Protected routes live under `src/routes/_authenticated/`.
- Auth routes live under `src/routes/(auth)/`.
- Clerk handles SSO; OTP-based CRM auth is a separate flow via `src/features/auth/`.

## API Conventions
- All HTTP calls go through `src/services/api.ts`. Do not create separate axios instances.
- Base URL comes from `VITE_API_URL` env var (default `http://localhost:8000`).
- Add new endpoint functions alongside existing ones in `api.ts`; group them with the relevant `ENDPOINT` constant.
- Use TanStack Query (`useQuery` / `useMutation`) to call API functions from components — do not call `api.ts` functions directly in components without Query.

## shadcn/ui Customization
Some components have been modified for RTL support and general fixes — **do not overwrite them via `npx shadcn add`**:
- Modified: `scroll-area`, `sonner`, `separator`
- RTL-updated: `alert-dialog`, `calendar`, `command`, `dialog`, `dropdown-menu`, `select`, `table`, `sheet`, `sidebar`, `switch`

Safe to update via CLI: all other components.

## Local Development
```bash
pnpm install --cpu=x64 --os=darwin   # first install or after wiping node_modules
pnpm run dev      # http://localhost:5173
pnpm run lint
pnpm run format
pnpm run build
```

## Conventions
- Keep feature logic in `src/features/<feature>/`; keep routes thin.
- Use Zustand only for client-side UI/auth state; use TanStack Query for all server state.
- Types in `src/types/` must stay aligned with backend Pydantic schemas.
- Use strict TypeScript; avoid `any`.
