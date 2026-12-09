# SVAMS — AGENTS.md

Project overview and guidance for AI agents working on the SVAMS codebase.

---

## 1. Project purpose

SVAMS (Seized Vehicle Auction Management System) is a web application for Hyderabad City Police to manage unclaimed and seized vehicles from registration through notices, proclamation and the claim period, then RTO inspection, disposal proposal, auction and handover or scrap disposal. A public citizen portal lists vehicles and takes online reclaim requests. Plan: `docs/FEATv3.md`.

**6 staff roles:** Super Admin, SHO, Police Admin (UV Cell), Auction Inspector (code `RTOInspector`), Auction Incharge, Auction Admin. Citizens need no account.

---

## 2. Tech stack (do not deviate)

| Layer | Technology | Version | Constraint |
|-------|-----------|---------|------------|
| Framework | React | 19 | C-001: no downgrade |
| Build tool | Vite | 8 (6.x) | C-002: no Webpack |
| Language | TypeScript | 5.7 | C-004: strict mode |
| Styling | Tailwind CSS | v4 | C-003: v4 only |
| Icons | Inline SVG components | — | R-011: from `Icons.tsx` |
| Forms | Shared components (no library) | — | R-013: use `Field` wrapper |
| Routing | react-router-dom | 7+ | Role guards required |
| HTTP | Fetch API (via service layer) | — | R-020: no direct fetch in components |
| Backend | Express 5, Drizzle ORM, PostgreSQL 16 | — | `server/`; every rule re-checked on the server |
| Deployment | Docker Compose (+ `docker-compose.prod.yml`) | — | `docs/DEPLOYMENT.md` |

---

## 3. Mandatory rules (RULES_AND_CONSTRAINTS.md)

- **R-001** TypeScript `strict: true` — no `any` (R-002)
- **R-003** Format with `oxfmt` before commit
- **R-004** Functional components + hooks only
- **R-005** Tailwind utility classes only; inline styles for dynamic values only
- **R-006** `export type` for type-only exports
- **R-007** All async ops need error handling
- **R-008** All async UI needs loading states
- **R-009** Shared UI components live in `src/shared/ui/`
- **R-010** Screens live in `src/screens/` or `src/features/`
- **R-011** Icons from `src/shared/ui/Icons.tsx`
- **R-012** Use shared `Button`, no raw `<button>`
- **R-013** Use shared `Field` for all form inputs
- **R-014** No prop drilling deeper than 3 levels
- **R-017** Mobile-responsive (`sm:`, `md:`, `lg:`)
- **R-019** API-backed: no mock API; the server checks permissions, scope and stage rules
- **R-020** All API calls via `src/api/service.ts`
- **R-021** API responses match `src/api/types.ts` interfaces
- **R-022** Proofs are optional when recorded but flagged; finalising shows a caution; scheduling an auction needs them

Security: S-001..S-011. RBAC: RBAC-001..RBAC-004. Activity and proofs: AL-001..AL-002, PR-001..PR-002.

---

## 4. Folder conventions

```
src/api/          — types.ts, service.ts (staffApi, publicApi), permissions.ts
src/components/   — AppShell, PublicLayout, PublicI18n, VehicleCase, AuctionStage, ApprovalOrder
src/contexts/     — AuthContext, OrgContext, SourceFilterContext
src/routes/       — AppRoutes.tsx (RouteGuard, RequireAuth)
src/screens/      — one file per area (PoliceStage, UVCell, AuctionRto, AuctionSales, …)
src/shared/ui/    — Button, Inputs, DataDisplay, FormComponents, Icons + index.ts barrel
server/src/       — routes/, lib/, db/schema/, middleware/; migrations in server/migrations
scripts/smoke.mjs — smoke test
```

New component → `src/shared/ui/`. New screen → `src/screens/`. New route → add to `PROTECTED_ROUTES` in `App.tsx` with its `roles`, and a menu item in `src/nav.tsx`.

---

## 5. Key entry points

- `src/main.tsx` — React root
- `src/App.tsx` — route table (ROUTES array) + AuthProvider + AppShell
- `src/contexts/AuthContext.tsx` — `useAuth()`: `user`, `login`, `logout`, `can(permission)`
- `src/nav.tsx` — role menus, home routes, role labels
- `src/api/service.ts` — `staffApi` (staff, token + refresh) and `publicApi` (portal, no token)
- `src/components/AuctionStage.tsx` — `useLoad`, `useSave`, `ProofBadges`, `useProofCaution`
- `server/src/routes/index.ts` — API route table; `server/src/lib/permissions.ts` — permission matrix

---

## 6. Adding a new screen

1. Create `src/screens/RoleScreenName.tsx`
2. Add route to `ROUTES` array in `src/App.tsx` with `roles` allowed
3. Add the nav item to the role's menu in `src/nav.tsx`
4. Import UI components from `src/shared/ui`
5. Run `npm run build` to verify type safety
6. Update `FRONTEND_DOC.md` screen catalog (R-007 documentation trigger)

---

## 7. Adding a new UI component

1. Create file in `src/shared/ui/` (e.g., `MyComponent.tsx`)
2. Export from `src/shared/ui/index.ts` barrel
3. Do NOT add to `src/components/ui.tsx` (legacy)
4. Document in `FRONTEND_DOC.md` (R-007)

---

## 8. Theme tokens (src/index.css)

- `--color-police-green: #145a43` — primary actions
- `--color-police-gold: #d4a017` — accents
- `--color-police-light: #f0fdf4` — backgrounds
- `--color-police-danger: #dc2626` — errors

Use `police-btn`, `police-input` CSS utilities where applicable.

---

## 9. Sign-in flow

1. Staff open `/login` (the public portal is `/`)
2. Employee ID + password are checked by the API (`/api/v1/auth/login`); lock-out and rate limits apply
3. The access token stays in memory; an httpOnly refresh cookie renews it
4. Redirect to the role's home; `RequireAuth` / `RouteGuard` enforce role access
5. Development accounts and passwords: `SETUP.md` §4.1

---

## 10. Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Dev server on :8443 |
| `npm run build` | `tsc && vite build` (type-check + bundle) |
| `npm run preview` | Preview production build |
| `npm run format` | oxfmt formatter |
| `docker compose up -d --build` | Full stack on :8080 |
| `node scripts/smoke.mjs --workflow` | Smoke test (dev stack) |

---

## 11. Related docs

- `README.md` — complete project documentation
- `PRD.md` — product requirements
- `FRONTEND_DOC.md` — frontend technical reference
- `RULES_AND_CONSTRAINTS.md` — mandatory rules & standards
- `SETUP.md` — installation & setup
