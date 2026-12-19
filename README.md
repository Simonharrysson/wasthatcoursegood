# Was that course good?

Course reviews and a study planner for engineering students at Linköping University.

Live at [wasthatcoursegood.vercel.app](https://wasthatcoursegood.vercel.app).

## What it does

- **Reviews.** Students rate and review the courses they have taken, so the next student can choose with more than the syllabus to go on.
- **Study planner.** Pick your programme and master's profile, add courses term by term, and see which degree requirements you have met and which are still open.

It covers twelve engineering programmes, from term 7 onwards.

## How it is built

- React, TypeScript and Vite for the site, with Tailwind for styling.
- Supabase for the database and live updates.
- Python scripts in `src/automation` that read the university's public curriculum pages, clean the result into structured JSON (`data/clean`) and upload it. `docs/curriculum_update_runbook.txt` describes the yearly update.
- Tests for the requirement parser in `tests`.

## Run it

```bash
npm install
npm run dev
```

The site needs two environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
