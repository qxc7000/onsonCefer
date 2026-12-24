# CeferMock

Mock exams in the Uzbek **Multilevel CEFR** format — Listening, Reading,
Writing and Speaking, each scored 0–75, the level taken from the average.

Students sit them at our centre in Tashkent on our computers, or online on
their own; Writing is always on paper. They log in with Telegram, book and
pay by card screenshot, the owner confirms, and the result comes back in
Telegram.

Live at **https://cefermock.chinozlik.uz**.

## Running it

```bash
npm install
npm run db:migrate     # Postgres 16; see .env.example
npm run dev            # localhost:3000
npm run bot            # the Telegram bot, its own process
```

Useful:

```bash
npm test               # vitest, no database needed
npm run lint
npm run smoke          # every route, every role, both languages
npm run inventory      # what is actually in the database
npm run db:seed        # load the authored papers
```

The bot needs a token in `.env`. **Use a test bot for development** — two
processes polling one token steal each other's messages, and the live bot
would break.

## Where to read next

1. **`CLAUDE.md`** — the map: every route, the folder layout, the hard rules.
2. **`docs/PLAN.md`** — the master plan: every page, flow, message and job,
   and what is done versus still to do. It wins over any older document.
3. `docs/DESIGN.md` — binding on every UI change.

Older notes under `docs/history/` describe earlier shapes of the product and
are kept only as history.
