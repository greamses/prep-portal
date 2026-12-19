---
name: last-light-godot
description: Handover for building the Android (Godot 4) version of "The Last Light", the Dread Maze adventure at home/games/maze/adventure. Written for Astra 6.3 to take the mobile game from here. Use for any task about the Godot port, the APK, the cloud Android build, in-app content updates, or porting a maze system (maze layout, heroes, gates, reasoning locks, conversations, prisoners, hunters) to Godot.
---

# The Last Light: Godot mobile build

You are taking over the mobile version of a finished web game. The web game
stays live for web players at https://www.prepportal.com.ng/home/games/maze/adventure/.
The Android app is a second, Godot-built version that players download.
Do not replace, wrap or break the web game.

## What the user asked for (their words, summarised)

- An Android APK built with **Godot**, built **in the cloud**: this PC has
  ~2 GB free disk, no Java and no Android SDK. Never install the Android
  toolchain locally.
- **Crisper graphics on phones** than the web version.
- **In-app updates**: new content reaches installed apps without a reinstall.
- The web game remains; the site offers the APK as a download.

## Read these before writing code

1. `references/game-map.md`: every web module, what it does, and where its
   Godot counterpart goes. Port behaviour from the JS, don't reinvent it.
2. `references/porting-plan.md`: the milestones, Godot architecture, and
   what to port literally versus rebuild.
3. `references/build-and-updates.md`: the GitHub Actions APK build,
   signing, versioning, and the content-pack update system.
4. `references/assets.md`: every model, animation, texture and track, with
   the Mixamo conventions that already cost a day to discover.
5. `references/house-rules.md`: the user's standing decisions about this game
   and how to work in this repo (deploys, commits, other sessions).

## Ground truth and tests

- The web JS is the spec. When unsure how something behaves, read the module
  in `home/games/maze/adventure/` or `home/games/maze/js/`.
- `node scripts/maze-gates-check.mjs` proves the reasoning locks are solvable
  with one answer, every gate opens from its note in each grade band, and the
  conversations are well formed. `node scripts/maze-check.mjs` checks the
  clocks and 100 layouts per chapter. Port these checks to GDScript (GUT or a
  headless `godot --headless -s` script) and run them in CI. A port of the
  generators that does not pass the same checks is not done.
- Seeds must match: `randomSource` in `story.js` is a 32-bit LCG
  (`n = imul(n,1664525)+1013904223 >>> 0; return n/2^32`). Reproduce it
  exactly with 32-bit masking in GDScript so a seed gives the same maze and
  the same gate codes on web and phone.

## First milestone (start here)

Chapter 1 playable on a phone, built by CI as a debug APK:
maze + walls from `layout()`, one hero with idle/run, touch joystick and
camera drag, the ten gates in order with their reasoning lock and device,
the keeper's note per grade band, the two chapter-1 conversations with
faces, the chapter-1 prisoners in cages, checkpoint save. Hunters and combat
come in milestone 2. See `references/porting-plan.md`.

## When you finish a unit of work

Commit with a clear message, push the branch, let CI build the APK, and
report the artifact link. Update the "Status" section at the bottom of
`references/porting-plan.md` so the next session knows where things stand.
