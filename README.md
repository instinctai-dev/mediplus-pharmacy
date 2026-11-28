# Desktop App Template

Offline-first Windows desktop app base: **Electron + React + Vite + TypeScript + better-sqlite3**.
Click "Use this template" on GitHub (or fork) to start a new system.

## Included
- Secure IPC: context isolation, sandboxed preload with channel allow-list, every call returns `{ok,data|error}`, session + role checks in the main process, CSP
- SQLite with versioned migrations (`electron/db/migrations`), generic CRUD `Repository`, entity registry with per-role access (`electron/entities.ts`)
- Backup (online `db.backup`) and validated restore with automatic safety copy
- Auth with roles (admin / manager / user), scrypt hashes, login throttle, forced default-password change, user management page
- i18n English + Arabic with RTL (`src/i18n`), light/dark/system theme from CSS tokens (`src/styles/tokens.css`)
- UI kit (`src/ui`): sidebar layout, topbar (search, notifications, user menu), stat cards, data table (server-side search/sort/pagination), modal, form fields, donut/line/bar charts (SVG, no deps), badges, toasts
- Export PDF / Excel (.xlsx) / CSV / JSON from any table or report via `<ExportButton getData=... />`; import JSON/CSV via `entity(name).import()`
- Receipt printing (80mm) and HTML to PDF (`electron/print.ts`, `electron/receipt.ts`)
- Settings page (language, theme, company/receipt info, backup/restore)
- CI: lint, typecheck, tests, build. Release workflow builds the Windows NSIS installer and publishes a GitHub Release on `v*` tags.

## Develop
```
npm install
npm run dev        # Vite + Electron with hot reload for the UI
npm run lint && npm run typecheck && npm test
npm run dist       # builds the Windows installer into ./release (run on Windows)
```
Default login on a fresh database: `admin` / `admin123` (you must change it on first sign-in).
Note: `npm install` rebuilds better-sqlite3 for Electron. To run the DB tests locally run `npm rebuild better-sqlite3` first (CI does this).

## Make a new system from this template
1. Rename in `package.json` (`name`, `productName`, `build.appId`) and `index.html` title; set `app.name` in `src/i18n/*`.
2. Add tables as new migrations (`electron/db/migrations/00N_*.ts`, register in `migrations.ts`). Remove `002_example.ts`, the `items` entity, and the Items/Dashboard demo when you no longer need them.
3. Register each table in `electron/entities.ts` (columns, searchable, validation, role access).
4. Copy `src/pages/Items.tsx` for each CRUD screen; add routes in `src/App.tsx` and links in `NAV` (`src/ui/Layout.tsx`).
5. Add strings to both `en.ts` and `ar.ts` (a test fails if keys differ).
6. Add `build/icon.ico` (256x256) for a custom installer icon.
7. Release: `git tag v1.0.0 && git push --tags`.

## Layout
```
electron/   main process: db, migrations, repository, ipc, auth, backup, export, print
shared/     types shared by main and renderer
src/        React app: pages, ui kit, i18n, theme, auth
tests/      vitest (db, csv/json/xlsx, receipt, i18n parity)
```
