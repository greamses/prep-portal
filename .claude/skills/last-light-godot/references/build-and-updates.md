# Cloud build and in-app updates

## How updates work now (2026-12-19, shell BUILD 3, live)

- `boot.gd` is the main scene. It mounts the newest verified pack, then
  loads `world.tscn`, so a pack replaces scripts, scenes, puzzles, models
  and textures. Only `boot.gd` and `updates.gd` are fixed in the APK.
- Every Android CI build exports the whole game as `content-<run>.pck`
  plus `manifest.json` (artifact `last-light-content`) and stamps
  `BUNDLED=<run>` into the APK so new installs don't re-download.
- To ship to players: set `.github/last-light-preview.json` to a green
  run (run id, full commit, new version) and push. `last-light-preview.yml`
  creates the versioned APK prerelease and refreshes the rolling release
  `last-light-updates` (pack first, then manifest, then
  `The-Last-Light.apk`). Installed apps download the pack on launch and
  apply it next launch. The site link `/downloads/last-light.apk`
  redirects to the rolling APK, so no site deploy is needed.
- Bump `BUILD` in `updates.gd` only for changes a pack cannot carry
  (boot.gd, updates.gd, engine version, permissions, plugins, Android
  manifest). Packs then carry `min_app` = new BUILD and older apps show
  "Get the new app" on the title screen.
- Installs of 0.1.0 and 0.2.0 have the old updater and must reinstall once.


## Build the APK on GitHub Actions (never locally)

Repo: `github.com/greamses/prep-portal` (use `gh`). Template:
`../templates/android-build.yml` → copy to `.github/workflows/`.

- Uses the official Godot headless binary + export templates of the same
  version (cache them). Java 17 via `actions/setup-java`, Android SDK via
  `android-actions/setup-android`, platform 34, build-tools 34.
- `export_presets.cfg` committed with an "Android" preset; the debug
  keystore is generated in CI (`keytool -genkeypair ... -alias androiddebugkey
  -storepass android`). Only path filters under `apps/last-light/**`
  trigger the build so the website's commits don't.
- Output: `last-light-debug.apk` as a workflow artifact. Release builds
  need a real keystore: ask the user to create it and add it as repo
  secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
  `ANDROID_KEY_ALIAS`). Never generate, print or commit a release key
  yourself.
- To offer the APK on the site, publish it as a GitHub Release asset and
  link it from the web game; don't commit APKs into the website.

## In-app updates without reinstalling

Godot can mount extra resource packs at runtime with
`ProjectSettings.load_resource_pack(path)`; files in a later pack replace
earlier ones at the same `res://` path.

1. Keep code stable in the APK; put content (puzzle data JSON, chapter
   data, conversations, textures, models, music) in `res://content/`.
2. CI also exports a content pack: `godot --headless --export-pack
   "Content" content-<N>.pck`, plus `manifest.json`
   `{version:N, min_app:M, url, sha256, size}`.
3. Host both on the website under `/apps/last-light/updates/` (served by the
   normal site deploy) or as a GitHub Release asset.
4. On launch the app fetches the manifest with `HTTPRequest`. If
   `version` > installed and `min_app` ≤ app build, it downloads to
   `user://content-N.pck`, checks the sha256, then loads it before the
   main scene. Keep the previous pack until the new one verifies; on any
   failure, play with what's installed. Show a small "Updated" note, never
   a blocking dialog.
5. Changes to GDScript logic can also ship in packs if the script paths
   stay the same, but anything touching engine version, permissions or
   plugins needs a new APK; bump `min_app` then.
