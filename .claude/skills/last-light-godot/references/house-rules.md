# House rules for this game and repo

## Decisions the user has made about the game

- The QR locks are **diagram** questions (entrance-exam figures: chains,
  pyramids, machines, grids, triangles, wheels, sequences, series,
  multistep chains, shopping, gears, balances). Not typed sums, not word
  problems. Every figure must have exactly one answer (test it).
- No repeats: deal lock types from a shuffled deck per band and never show
  the same figure twice in a run.
- Grades 3–5 need multistep, sequence and series questions too, not only
  one-step addition and subtraction.
- Junior notes state the answer plainly. No hidden twists for juniors;
  players read them as "correct answer rejected".
- Conversations are long (about 8 lines) and show faces, not names.
- Prisoners are distinct Mixamo characters, never tinted copies.
- The door control is a realistic iron-and-brass handle.
- Gates are inspired by escape-room games in general. Don't copy any
  specific game's art, names or levels.
- Audience is children and teens: no gore beyond what the web game has.

## How to work here

- Commit trailer and commit style: follow the repo's recent commits.
- Other Claude/Codex sessions work in this repo at the same time. Before
  any push or deploy, run `git fetch` and look at `git log`. Never
  overwrite or revert someone else's work.
- Website deploys use `npm run deploy` (Vercel + Cloudflare purge). You
  only need it when you change files the website serves (for example the
  APK download link or update packs). Check the live production deploy
  first: `vercel api "/v6/deployments?limit=1&target=production&projectId=prep-portal"`.
- The C: drive is nearly full. Keep downloads, builds and caches in the
  cloud; clean any local temp files you create.
- Tests must run silently (`--mute-audio` for browsers, no sound in
  headless Godot).
