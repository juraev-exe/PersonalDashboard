# LifeOS

**A personal life-operating-system dashboard** — tasks, habits, five daily prayers, focus sessions, projects, notes, and finances, all in one offline-first React app.

[![CI](https://github.com/juraev-exe/PersonalDashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/juraev-exe/PersonalDashboard/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/demo-live-2f7d54?style=flat-square)](https://personal-dashboard-vert-six.vercel.app)
![React](https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?style=flat-square&logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-optional-3ecf8e?style=flat-square&logo=supabase&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8?style=flat-square&logo=pwa&logoColor=white)

Most personal-productivity stacks end up as five apps that quietly disagree about what "today" means. LifeOS collapses them into one: a single React app where a finished pomodoro, a completed habit, and a logged prayer all feed the same XP bar — and the whole thing works offline before it ever talks to a server.

## Try it

- **Live app:** [personal-dashboard-vert-six.vercel.app](https://personal-dashboard-vert-six.vercel.app)
- No account and no sign-in: it opens straight to your dashboard. Everything is saved on the device you use. **Save a backup** in Settings saves a copy you can restore elsewhere.
- To use the same data on the website, an Android phone and a Windows PC, turn on **Sync** in Settings and enter the code it shows on the other devices (see [Sync between devices](#sync-between-devices)).
- Installable as a PWA (works offline once cached) and reflows into a mobile bottom-nav layout below tablet width.

## Modules

| | |
|---|---|
| **Productivity** | Dashboard, Pomodoro timer, Tasks, Habits, five-daily-prayer tracker, a distraction-free Focus Mode, and Digital Detox screen-time tracking |
| **Learning** | Journal, Goals, Weekly Review |
| **Projects** | A lightweight tracker with progress bars, tech tags, and GitHub links (this repo is tracked in it) |
| **Personal** | Calendar with Google Calendar sync, Notes, Finance |
| **Insights** | Recharts-driven Analytics, plus Settings for theme, sidebar behavior, and integrations |

A shared **gamification layer** — XP, levels, and achievements — sits underneath all of it, so progress in any module counts toward the same reward loop.

**Quick capture** (Ctrl+K, or New → Quick Add) turns one typed or spoken sentence into the right item: `Call mom tomorrow 5pm` becomes a calendar event, `Spent 25 on lunch` an expense, `Note: gift ideas` a note, and `Submit essay every friday !high #university` a weekly, high-priority University task. It shows what it understood before saving, and can be undone after. The task boxes on the Dashboard and the Tasks page read the same language.

The **Weekly Review** compares a week with the one before it, lets you move or finish what is still open, and saves your reflections as a note.

The **Calendar** also takes `.ics` files from Outlook, Apple Calendar or a university timetable, including repeating events, and exports its own events the same way.

Tasks and Habits also sync two-way with Notion: property mapping is type-based rather than assuming a fixed database schema, so it adapts to however you've named your columns instead of requiring a specific template.

## Why it's built this way

The whole app is designed to be useful with **zero configuration**. Every store reads and writes through a services layer (`storage.ts`) that keeps everything in `localStorage`. The stores can also write to Supabase Postgres, but nothing uses that while the app has no accounts.

```
Pages (React Router)
   ↓
Zustand stores (state)
   ↓
Services layer  ──►  localStorage (always available)
                 ──►  Supabase Postgres + RLS (not used without accounts)
```

## Getting started

```bash
git clone https://github.com/juraev-exe/PersonalDashboard.git
cd PersonalDashboard/lifeos
npm install
npm run dev
```

Open `http://localhost:5173` — that's it, no setup or sign-in required.

```bash
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run build        # tsc && vite build
```

CI runs typecheck, test, and build on every push to `main` and every pull request (see [`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

### Optional: connect Supabase

Copy `lifeos/.env.example` to `lifeos/.env` and fill in your project's keys to connect Google Calendar from Settings. Your data stays in the browser either way:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

The schema lives in [`supabase/migrations`](supabase/migrations) — see [`supabase/README.md`](supabase/README.md) for setup options.

### Sync between devices

Sync needs a Supabase project with [`20261227120000_device_sync.sql`](supabase/migrations/20261227120000_device_sync.sql) and then [`20261227180000_device_sync_limits.sql`](supabase/migrations/20261227180000_device_sync_limits.sql) applied. One device makes a 26-character code, and the others enter it. The data is encrypted on the device with a key made from that code, so the server only stores unreadable text. Anyone with the code can read and change the data, and a lost code cannot be recovered. When two devices change the same item, the latest change wins.

Anyone who opens the website can start a code of their own, and the server has room for only 10. Once your devices are linked, close it to new codes in the Supabase SQL Editor. Your devices keep syncing, and others can still join with your code:

```sql
UPDATE public.lifeos_sync_setup SET accepts_new = FALSE;
```

### Android app

Built with [Capacitor](https://capacitorjs.com). Needs JDK 21 and the Android SDK (`JAVA_HOME` and `ANDROID_HOME`).

```bash
npm run build:app        # the pages, into dist-app
npx cap sync android
cd android && ./gradlew assembleDebug
```

The file to install is `lifeos/android/app/build/outputs/apk/debug/app-debug.apk`. It is signed with a debug key, which is fine for your own phone but not for Google Play.

### Windows app

Built with [Tauri](https://tauri.app). Needs [Rust](https://rustup.rs).

```bash
npm run windows
```

The installer is written to `lifeos/src-tauri/target/release/bundle/nsis`. It is not signed, so Windows may show a warning the first time.

Both apps carry the pages inside them and work offline. After changing the code, build and install them again. Google sign-in works only on the website.

### Run with Docker instead

```bash
docker compose up
```

Serves the dev server on `http://localhost:5173` (see [`Dockerfile`](lifeos/Dockerfile) / [`docker-compose.yml`](docker-compose.yml)). On Windows, `start-dashboard-docker.bat` / `stop-dashboard-docker.bat` wrap the same commands.

## Tech stack

- **Frontend** — React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · Zustand · TanStack Query · React Router 7 · Framer Motion · Recharts
- **Backend** — Supabase (Postgres · Auth · Row-Level Security)
- **Integrations** — Google Calendar & Sheets OAuth · Notion API (two-way sync) · Spotify
- **Testing** — Vitest · Testing Library · GitHub Actions CI
- **Apps** — Capacitor (Android) · Tauri (Windows)
- **Deploy** — Vercel (serverless) or Docker + nginx

## Project structure

```
lifeos/
├─ src/
│  ├─ pages/       one route component per module screen
│  ├─ stores/      Zustand stores, one per domain (tasks, habits, prayers, …)
│  ├─ services/    storage.ts / supabase.ts / dbMapper.ts / google & notion clients
│  ├─ components/  layout (Sidebar, BottomNav, TopNav, Interactive3DOrb, …) and icons
│  ├─ hooks/       useInitData, usePomodoro, useKeyboardShortcuts, useEventReminders
│  └─ data/        seed content and achievement definitions
└─ api/notion.ts   Vercel serverless proxy for the Notion API

supabase/
└─ migrations/     Postgres schema (tables, RLS policies, constraints)
```

---

Built solo, end to end — schema, state, UI, and both deploy paths.
