# Contributing

Issues and pull requests are welcome.

## Development setup

You need Node.js 20.12+ and PostgreSQL. You don't need a Pi: demo mode simulates one.

```bash
npm install
cp .env.example .env   # fill it in, and set DEMO_MODE=true
npm run dev
```

Before opening a pull request, run:

```bash
npm run check && npm test && npm run build
```

## Where things live

| Path | What it does |
| --- | --- |
| `client/src/pages/` | One file per page |
| `client/src/components/` | Metric cards, charts and sidebar; `ui/` holds shadcn/ui components |
| `server/routes.ts` | API endpoints |
| `server/auth.ts` | Login and sessions |
| `server/backend.ts` | Picks the machine to act on: Pi over SSH, this machine, or the demo |
| `server/systemInfo.ts` | Shell commands and the parsers for their output |
| `server/demo.ts` | Simulated data |
| `server/discordAlerts.ts` | Background threshold checks |
| `shared/schema.ts` | Database tables and shared types |
| `docs/design-guidelines.md` | Look and feel |

## Common changes

- **New metric:** add the command and parsing in `systemInfo.ts`, the field in `shared/schema.ts`, and a fake value in `demo.ts`.
- **Database change:** edit `shared/schema.ts`, run `npm run db:generate`, and commit the new file in `migrations/`. Migrations run when the server starts.
- **Commands with user input:** validate the input before it reaches the shell, and add a test, as `controlService` does.
