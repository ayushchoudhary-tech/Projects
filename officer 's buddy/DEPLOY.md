# Deploying Officer's Buddy to Render

Everything below was verified locally on 2026-08-31: the exact build and start
commands in `render.yaml` were run from the repo root and the server answered
200 on the `$PORT` Render injects.

## The one awkward thing

This app is **not** at the repo root. The git root is `D:/projects` (remote
`ayushchoudhary-tech/Projects`), which holds five projects, and the app lives in
a folder literally named `officer 's buddy` — a space *and* an apostrophe.

Rather than rely on Render's **Root Directory** field (an apostrophe is a bad
thing to hand to a path parser you don't control), the blueprint at the repo
root, `../render.yaml`, cds into the folder with explicit quoting:

```yaml
buildCommand: cd "officer 's buddy" && npm ci --include=dev && npm run build
startCommand: cd "officer 's buddy" && npm start
```

Both were run locally from `D:/projects` and both work.

## Steps

1. **Get the code onto the default branch.** The work is on
   `officers-buddy-loops-2-6`; Render's blueprint deploys the repo's default
   branch, which is `main`.

   ```sh
   git checkout main
   git merge officers-buddy-loops-2-6
   git push origin main
   ```

2. **Render → New → Blueprint**, pick the `Projects` repo, **Apply**. It reads
   `render.yaml` at the root and creates the `officers-buddy` web service.

3. **Wait for the first build** (~3–5 min: `npm ci` plus a Next build).

You get `https://officers-buddy.onrender.com` (or a suffixed name if taken).

## Two things that will bite you if you skip them

- **`--include=dev` is load-bearing.** Render sets `NODE_ENV=production`, which
  makes `npm ci` skip devDependencies — and `typescript` and `tailwindcss` are
  devDependencies here. Without the flag the Next build fails.
- **Free tier sleeps.** After 15 minutes idle the service spins down, and the
  next request takes ~50 seconds to cold-start. Before showing the demo live,
  load the URL once and let it wake up. $7/mo Starter removes this.

## ANTHROPIC_API_KEY is optional

`render.yaml` declares it `sync: false`, so Render prompts for it and accepts
blank. The SSB mock interview (`/ssb/interview`) calls Claude when the key is
set and falls back to the PIQ-derived scripted interviewer when it is absent,
rejected, or erroring — so **the demo is fully functional with no key**. Set it
in the Render dashboard (Environment → Add) to enable the model-driven version;
it takes effect on the next deploy.

## What the demo does NOT persist

Auth, syllabus progress, mock attempts and SSB sessions are all **localStorage**
(`src/modules/auth/storage.ts`). That is per-browser, not server-side:

- Data survives reloads on the same browser, and is lost in a private window.
- Two people opening the demo see separate, empty accounts.
- Nothing is stored on Render, so a redeploy loses nothing.

For a demo this is fine, and arguably better — every viewer gets a clean start.
It is not a limitation to apologise for on stage, but don't claim it's a real
backend. Moving to one means replacing that single module.

## Demo path that shows the loops connected

Sign up → **Eligibility** (see which entries you qualify for, with the sourced
reason) → tap **Syllabus** on a card → tap **Mock tests** (opens filtered to
that exam) → take a paper → the result's **weak areas** link straight into
**Resources** for those subjects → **Progress** dashboard aggregates it all →
**SSB** module → back to the dashboard.

## Alternative: a dedicated repo

Cleaner if you want the demo repo to hold only this app — it also drops the
quoted-`cd` workaround, since the app would be at the root.

```sh
cd "D:/projects/officer 's buddy"
# copy render.yaml back to this folder first and drop the two `cd "..." &&`
# prefixes from buildCommand/startCommand
git init && git add -A && git commit -m "Officer's Buddy"
gh repo create officers-buddy --private --source=. --push
```

Then point Render at that repo instead. Note this starts a fresh history — the
existing commits stay in the `Projects` repo.
