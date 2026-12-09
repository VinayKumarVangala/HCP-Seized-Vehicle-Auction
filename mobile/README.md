# SVAMS Field (mobile)

SVAMS Field is the internal Android app for on-site work: photos, documents and the field steps of the SVAMS workflow. It uses the same API as the web app, and the server decides every permission, scope and stage rule.

| Document | Content |
|---|---|
| [FEAT_MOBILE.md](FEAT_MOBILE.md) | The plan |
| [../docs/mobile/REVIEW.md](../docs/mobile/REVIEW.md) | Review of the plan: corrections, risks, proposed server work |
| [../docs/mobile/DECISIONS.md](../docs/mobile/DECISIONS.md) | What 0.1.0 does and why |
| [../docs/mobile/BUILD.md](../docs/mobile/BUILD.md) | Build, test on a phone, sign and release |

## Layout

```text
src/app/         screens (Expo Router: one file per route)
  (tabs)/        My Tasks, Find, Outbox, Me
  vehicle/[id]   vehicle page; buttons come from the server's `actions`
  register       SHO registration with guided photos
  attach/ notice/ tgpau/ court-hold/   SHO and court-hold forms
  batch/[id], inspect                  Auction Inspector yard run and inspection card
  capture        guided camera
src/lib/         api client, session and lock, Outbox (SQLCipher), media, hooks, labels
src/ui/          shared components (Button, Field, Card, Alert, EvidenceSlot…)
plugins/         Expo config plugin for release signing
scripts/         build-apk.mjs
```

API types and the permission list are imported from the web app (`@shared/types`, `@shared/permissions` → `../src/api`), not copied.

## Rules

Same intent as the web rules: no `any`, shared components (no raw `Pressable` in screens), a loading and an error state for every call, no `console.log`. Run `npx tsc --noEmit` and `npx expo-doctor` before a commit.
