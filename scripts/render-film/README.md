# Render a PrepBot film to a video file (and to YouTube)

A film is played in PrepBot's real TV inside a headless Chrome on GitHub's machines, its frames
streamed into ffmpeg and its voice and drawing sounds laid on the soundtrack where they happen.
The result is an H.264/AAC MP4 with its index at the front, which plays to the end on a phone.
Nobody has to watch it, and nothing is screen-recorded.

- **Start it:** the TV's YouTube key (admin, in the tools menu), or GitHub → Actions → *Render film* → *Run workflow*.
- **The file:** `https://github.com/greamses/prep-portal/releases/download/films/<film id>.mp4`
- **Time:** about one and a half times the film's length.
- **Cost:** GitHub Actions is free for this public repo. ElevenLabs is charged only for lines not
  already in the cache (`.render-cache`, kept between runs), and lines kept in the film editor
  are never charged again.

## One-time set-up

### 1. Secrets on GitHub
Repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | What |
|---|---|
| `ELEVENLABS_API_KEY` | the same key the site uses (Vercel env) |
| `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN` | for YouTube, see 3 |

### 2. The TV key (Vercel env)
The key calls `/api/admin/render-film`, which starts the workflow with `GH_DISPATCH_TOKEN`, the
same token the CBT *Publish* button uses: a fine-grained token for this repo with
**Actions: Read and write**. Optional: `GH_RENDER_REF`, the branch to run on (default
`grammar-cups-editing`, which must contain `.github/workflows/render-film.yml`).

### 3. YouTube (can be done from a phone browser)
1. <https://console.cloud.google.com> → create a project (e.g. *PrepBot uploader*).
2. **APIs & Services → Library** → enable **YouTube Data API v3**.
3. **OAuth consent screen** → External → app name, your email → scope
   `https://www.googleapis.com/auth/youtube.upload` → add your Google account as a test user.
   Then **Publish app** (to *In production*). In *Testing* the refresh token stops working after
   7 days. Unverified is fine for your own channel: Google shows a warning you click through.
4. **Credentials → Create credentials → OAuth client ID** → *Web application* → authorised
   redirect URI `https://developers.google.com/oauthplayground` → copy the client ID and secret.
5. <https://developers.google.com/oauthplayground> → gear icon → *Use your own OAuth credentials*
   → paste them → in Step 1 type `https://www.googleapis.com/auth/youtube.upload` → *Authorize APIs*
   → sign in with the account that owns the channel (choose the PrepBot channel if asked) →
   *Exchange authorization code for tokens* → copy the **Refresh token**.
6. Put the three values in the GitHub secrets above.

**Private until audited.** YouTube locks videos uploaded through a new, unaudited API project as
private. Ask once (free) with the *YouTube API Services – Audit and Quota Extension Form*. Until
then, publish each video yourself in YouTube Studio. Custom thumbnails need a phone-verified
channel; without one, the upload still succeeds and only the thumbnail is skipped.

## Running it on a computer
```
npm i --no-save playwright && npx playwright install chromium
ELEVENLABS_API_KEY=... node scripts/render-film/render.mjs --film sim-eq --out out
```
Needs ffmpeg with libx264. `--encode 0` plays the film and writes only the timeline and the
description. `RENDER_FAKE_VOICE=1` (with no key) uses silent lines of the right length, for testing.
