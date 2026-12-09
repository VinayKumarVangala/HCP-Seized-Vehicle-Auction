# SVAMS — CLAUDE.md

Instructions for Claude Code agents working on the SVAMS repository.

See also `AGENTS.md` for the project overview and tech stack.

---

## Working context

- Repository: `D:\PROJECTS\HCP\Police Seized Vehicle Auction`
- Frontend (React 19 + Vite + Tailwind v4 + TypeScript 5.7) and API (`server/`: Express 5 + Drizzle + PostgreSQL 16), run with Docker Compose
- Plan and change notes: `docs/FEATv3.md`; changes: `CHANGELOG.md`
- Docs: README.md, PRD.md, FRONTEND_DOC.md, RULES_AND_CONSTRAINTS.md, SETUP.md, AGENTS.md

---

## Before writing code

1. Read `RULES_AND_CONSTRAINTS.md` — mandatory rules are enforced in code review.
2. Read `AGENTS.md` — folder conventions and entry points.
3. Check `src/api/types.ts` before creating new types — reuse existing interfaces.
4. All API calls go through `src/api/service.ts` (`staffApi` for staff, `publicApi` for the citizen portal). No direct `fetch` in components.
5. New UI components → `src/shared/ui/` + export from `src/shared/ui/index.ts`.
6. New screens → `src/screens/` + route in `PROTECTED_ROUTES` in `src/App.tsx` + nav item in `src/nav.tsx`.
7. Use `useAuth()` for session/role; `can(permission)` for RBAC (the server re-checks every request).
8. Run `npx tsc --noEmit` (root and `server/`) and `npm run build` before considering a task done; `node scripts/smoke.mjs --workflow` on the Docker stack for workflow changes.

---

## Common patterns

### Screen component
```tsx
import { Alert, Card, PageHeader, Table } from '../shared/ui';
import { staffApi } from '../api/service';
import { Loading, useLoad, useSave } from '../components/AuctionStage';
import { useAuth } from '../contexts/AuthContext';

export const MyScreen = () => {
  const { can } = useAuth();
  // loading (R-008) and error (R-007) state for the load
  const { data, loading, error, reload } = useLoad(() => staffApi.valuations({ page: 1 }), []);
  // saving, form error and field errors for actions
  const s = useSave();

  if (loading && !data) return <Loading />;

  return (
    <div>
      <PageHeader title="My Screen" subtitle="Description" />
      {(error ?? s.error) && <Alert type="danger">{error ?? s.error}</Alert>}
      <Card padding="none">
        <Table columns={[]} data={data?.data ?? []} loading={loading} />
      </Card>
    </div>
  );
};
```

### Role guard in App.tsx
```tsx
{ path: '/auction/valuations', element: <Valuations />, roles: ['AuctionAdmin', 'AuctionIncharge'] },
```

### Icon usage
```tsx
import { SearchIcon, Button } from '../shared/ui';
// or aliases: import { Search } from '../shared/ui';
```

---

## Verification checklist

- [ ] `npx tsc --noEmit` — no errors in `src/`
- [ ] `npm run build` — production bundle succeeds
- [ ] `npm run format` — applied (oxfmt)
- [ ] New screen accessible by intended role only
- [ ] Loading states on all async operations
- [ ] Error handling on all async operations
- [ ] Mobile-responsive (`sm:`, `md:`, `lg:` classes)
- [ ] Docs updated (README/FRONTEND_DOC per RULES_AND_CONSTRAINTS section 9)

---

## Do NOT

- Use `any` type (R-002)
- Add raw `<button>` elements — use shared `Button` (R-012)
- Put UI components in `src/components/ui.tsx` — that file is legacy (use `src/shared/ui/`)
- Commit `.env` with secrets (S-006, V-001)
- Skip `npm run build` before commit (V-002)
- Leave `console.log` / `debugger` / commented code (V-005)
