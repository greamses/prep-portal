#!/usr/bin/env node
/* ============================================================================
   UPLOAD A RENDERED FILM TO THE PREPBOT YOUTUBE CHANNEL
   ----------------------------------------------------------------------------
   *"can you send the videos directly to my youtube" / "it can live there"*

     node scripts/render-film/youtube.mjs --meta out/<id>.json [--privacy private|unlisted|public]
                                          [--thumb tools/film-thumbnail/png/<id>.png]

   YouTube Data API v3: a resumable upload (the file goes up in one stream,
   and the session survives a slow line), then the film's own thumbnail.
   Free: an upload costs 1,600 of the 10,000 quota units a day the API gives
   every project, so about six videos a day.

   Env (GitHub secrets): YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN — an
   OAuth client of a Google Cloud project with the YouTube Data API enabled,
   and a refresh token for the channel (scripts/render-film/README.md says how).

   NOTE: until the Cloud project passes YouTube's (free) API audit, YouTube
   locks every video uploaded through it as PRIVATE, whatever is asked for.
   ========================================================================== */

import fs from "node:fs";
import path from "node:path";

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const metaPath = arg("meta");
if (!metaPath) { console.error("usage: youtube.mjs --meta out/<id>.json [--privacy private] [--thumb file.png]"); process.exit(2); }
const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
const file = path.resolve(path.dirname(metaPath), meta.file);
const privacy = arg("privacy", "private");
const thumb = arg("thumb", "");
const { YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN } = process.env;
if (!YT_CLIENT_ID || !YT_CLIENT_SECRET || !YT_REFRESH_TOKEN) {
  console.error("YouTube is not set up: add YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN as GitHub secrets.");
  process.exit(3);
}

/* a fresh access token from the channel's refresh token */
const tok = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: YT_CLIENT_ID, client_secret: YT_CLIENT_SECRET, refresh_token: YT_REFRESH_TOKEN, grant_type: "refresh_token" }),
});
const tj = await tok.json();
if (!tok.ok || !tj.access_token) { console.error("Google sign-in failed:", tj.error_description || tj.error || tok.status); process.exit(4); }
const auth = { Authorization: `Bearer ${tj.access_token}` };

/* the upload: a session first (the details), then the file */
const size = fs.statSync(file).size;
const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
  method: "POST",
  headers: { ...auth, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Length": String(size), "X-Upload-Content-Type": "video/mp4" },
  body: JSON.stringify({
    snippet: { title: meta.title, description: meta.description, tags: meta.tags, categoryId: "27" },   // 27: Education
    status: { privacyStatus: privacy, embeddable: true },
  }),
});
if (!init.ok) { console.error("YouTube refused the upload:", init.status, (await init.text()).slice(0, 400)); process.exit(5); }
const session = init.headers.get("location");
console.log(`uploading ${(size / 1048576).toFixed(1)} MB ...`);
const up = await fetch(session, {
  method: "PUT",
  headers: { ...auth, "Content-Type": "video/mp4", "Content-Length": String(size) },
  body: fs.createReadStream(file),
  duplex: "half",
});
const video = await up.json().catch(() => ({}));
if (!up.ok || !video.id) { console.error("The upload did not finish:", up.status, JSON.stringify(video).slice(0, 400)); process.exit(6); }
const url = `https://youtu.be/${video.id}`;
console.log("uploaded:", url, "(", video.status?.privacyStatus, ")");

/* the film's own thumbnail (a channel must be phone-verified for custom thumbnails; a refusal is not a failure) */
if (thumb && fs.existsSync(thumb)) {
  const t = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${video.id}`, {
    method: "POST", headers: { ...auth, "Content-Type": "image/png" }, body: fs.readFileSync(thumb),
  });
  console.log(t.ok ? "thumbnail set" : `thumbnail not set (${t.status}): ${(await t.text()).slice(0, 200)}`);
}
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n**On YouTube:** ${url} (${video.status?.privacyStatus})\n`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `youtube=${url}\n`);
