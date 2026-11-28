/* ============================================================================
   RECORD A FILM STRAIGHT TO A VIDEO FILE (MediaRecorder)
   ----------------------------------------------------------------------------
   *"Write a js function using the mediarecorder api for download of the videos
   so I dont have to screen record. Keep the file size manageable with target
   bitrate while keep resolution crisp."*

   A page cannot hand its own DOM to MediaRecorder: the only stream a browser
   will make of rendered HTML (SVG, MathJax, CSS animation, GSAP) is a CAPTURE
   of the tab. So this asks once for THIS tab (`preferCurrentTab`: Chrome offers
   a one-click "Share this tab", no picking a window), then:

     CROP      Region Capture (`CropTarget` + `track.cropTo`) cuts the tab down
               to the TV screen alone: no controls, no page round it. Chrome 104+.
               Elsewhere the whole tab is recorded.
     CRISP     the recording is the screen at the DISPLAY'S OWN PIXELS (CSS size
               x devicePixelRatio, nothing scaled up), and the track is marked
               `contentHint = "detail"`, which tells the encoder to drop frames
               before it drops resolution when the bitrate is tight. A drawing
               lesson is text and lines: sharpness matters, motion barely does.
     SMALL     a target bitrate worked out from the pixels actually captured,
               per codec (VP9 needs about half what H.264 does for the same
               look), so 1080p is about 2 Mbps (15 MB a minute) and a smaller
               window gets proportionally less, never a blanket number.
     SOUND     the tab's own audio: the recorded voice (an <audio> element) and
               the drawing sounds (WebAudio). The browser's built-in speech
               voice is spoken by the operating system, not the tab, and is NOT
               in a tab capture; the recorder says so if that is what is playing.

   MEMORY      each one-second chunk is written to disk (OPFS) as a numbered part
               the moment it arrives, and the parts are combined into one file at
               the end (see THE PARTS ON DISK below), so a long film never builds
               up in RAM.

   The file is MP4 (H.264 + AAC) where the browser can write it (Chrome 126+),
   which plays everywhere, else WebM (VP9 + Opus).
   ========================================================================== */

/** Which container + codecs this browser can record, best first, with its bits-per-pixel budget. */
const FORMATS = [
  /* bits per pixel per frame. A tour MOVES (a pointer, cards sliding, a page scrolling), and the first
     budget, sized for slow drawings, broke into blocks whenever it did ("The recording is also
     glitching"): about 6 Mbps at 1080p for H.264 now, 4 for VP9 */
  { mime: "video/mp4;codecs=avc1.640028,mp4a.40.2", ext: "mp4", bpp: 0.1 },
  { mime: "video/mp4;codecs=avc1,mp4a.40.2", ext: "mp4", bpp: 0.1 },
  { mime: "video/webm;codecs=vp9,opus", ext: "webm", bpp: 0.065 },
  { mime: "video/webm;codecs=vp8,opus", ext: "webm", bpp: 0.1 },
  { mime: "video/webm", ext: "webm", bpp: 0.1 },
];

export const canRecord = () =>
  typeof window !== "undefined" && typeof MediaRecorder === "function" && !!navigator.mediaDevices?.getDisplayMedia;

export function pickFormat(prefer = "auto") {
  const list = prefer === "webm" ? FORMATS.filter((f) => f.ext === "webm") : prefer === "mp4" ? FORMATS.filter((f) => f.ext === "mp4") : FORMATS;
  return list.find((f) => MediaRecorder.isTypeSupported(f.mime)) || null;
}

/**
 * The bitrate for a picture this size: pixels x frames x bits-per-pixel, kept
 * between a floor (so a small window is still readable) and a ceiling (so a
 * 4K screen does not make a 100 MB minute).
 */
export function targetBitrate(width, height, fps, bpp, { min = 1_500_000, max = 9_000_000 } = {}) {
  return Math.round(Math.max(min, Math.min(max, width * height * fps * bpp)));
}

/**
 * Ask for this tab, cut it down to `element`, and get a recorder ready (not started).
 * Call it from a click: the browser only offers the capture in answer to one.
 *
 * Returns { start(), stop() → Promise<Blob>, ext, mime, size(), bitrate, onEnded(fn), cancel() }.
 */
export async function captureElement(element, { fps = 30, format = "auto", audioBitrate = 128_000, bpp = null } = {}) {
  if (!canRecord()) throw new Error("This browser cannot record a tab. Use Chrome or Edge on a computer.");
  const fmt = pickFormat(format);
  if (!fmt) throw new Error("This browser cannot write a video file.");

  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: { ideal: fps, max: fps }, displaySurface: "browser", cursor: "never" },
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false },
    preferCurrentTab: true,          // Chrome: "Share this tab" in one click
    selfBrowserSurface: "include",
    surfaceSwitching: "exclude",
    systemAudio: "exclude",
  });
  const [video] = stream.getVideoTracks();
  /* text and lines: keep the resolution, give up frames first */
  try { video.contentHint = "detail"; } catch { /* old browser */ }

  /* only the screen, not the page round it */
  let cropped = false;
  if (typeof window.CropTarget === "function" && typeof video.cropTo === "function") {
    try { await video.cropTo(await window.CropTarget.fromElement(element)); cropped = true; } catch (err) { console.warn("Recording the whole tab: could not crop", err); }
  }

  /* the size we will actually get: the element at the display's own pixels */
  const dpr = window.devicePixelRatio || 1;
  const box = (cropped ? element : document.documentElement).getBoundingClientRect();
  const w = Math.round(box.width * dpr), h = Math.round(box.height * dpr);
  const bitrate = targetBitrate(w, h, fps, bpp ?? fmt.bpp);

  const hasAudio = stream.getAudioTracks().length > 0;
  const rec = new MediaRecorder(stream, {
    mimeType: fmt.mime,
    videoBitsPerSecond: bitrate,
    ...(hasAudio ? { audioBitsPerSecond: audioBitrate } : {}),
    /* a keyframe every two seconds, so the file seeks well (Chrome reads this; others ignore it) */
    videoKeyFrameIntervalDuration: 2000,
  });
  /* CHUNKS GO TO DISK, NOT MEMORY: each second's data is written as its own numbered part file
     (./film-record.js partStore), and only combined at the end */
  const store = await partStore(fmt);
  let bytes = 0;
  rec.addEventListener("dataavailable", (e) => { if (e.data?.size) { bytes += e.data.size; store.put(e.data); } });

  /* "Stop sharing" in the browser's own bar ends the recording too */
  const ended = [];
  video.addEventListener("ended", () => ended.forEach((fn) => fn()));

  const release = () => stream.getTracks().forEach((t) => t.stop());
  let stopping = null;

  return {
    ext: fmt.ext,
    mime: fmt.mime,
    bitrate,
    width: w,
    height: h,
    cropped,
    hasAudio,
    size: () => bytes,
    onEnded: (fn) => ended.push(fn),
    /* a chunk a second: a long film is not held as one buffer, and a crash keeps what came before */
    start: () => { if (rec.state === "inactive") rec.start(1000); },
    stop() {
      if (stopping) return stopping;
      stopping = new Promise((resolve) => {
        /* the last chunk lands after "stop", then every part is on disk, then they are combined */
        const finish = () => { release(); setTimeout(() => store.combine().then(resolve), 0); };
        if (rec.state === "inactive") { finish(); return; }
        rec.addEventListener("stop", finish, { once: true });
        try { rec.requestData(); } catch { /* fine */ }
        rec.stop();
      });
      return stopping;
    },
    /** after the file has been handed over: the parts are deleted from disk */
    cleanup: () => store.drop(),
    cancel() { try { if (rec.state !== "inactive") rec.stop(); } catch { /* fine */ } release(); store.drop(); },
  };
}

/* ═══ THE PARTS ON DISK ═══════════════════════════════════════════════════
   *"use data chunks for large videos to prevent exhaustion of memory. we combine the chunks into
   one file later"*. The browser's private file store (OPFS, navigator.storage.getDirectory) needs
   no prompt. A recording is a folder, `pp-rec/<time>-<ext>/`, of part files 000001.part,
   000002.part ... written one after another as MediaRecorder hands them over (a chunk a second).
   The chunks of ONE recording are consecutive bytes of one stream, so laid end to end in order
   they ARE the file, MP4 or WebM alike. Combining is `new Blob([part1, part2, ...])` over the
   parts as Files from disk: the browser refers to them rather than copying them into memory, so
   an hour of film costs no more RAM than a minute. Where OPFS is missing (old Safari, private
   windows) the parts are kept in memory as before. */
const ROOT = "pp-rec";

async function partStore(fmt) {
  const type = fmt.mime.split(";")[0];
  let dir = null, name = "";
  try {
    const root = await navigator.storage.getDirectory();
    const top = await root.getDirectoryHandle(ROOT, { create: true });
    name = `${Date.now()}-${fmt.ext}`;
    dir = await top.getDirectoryHandle(name, { create: true });
  } catch { dir = null; }

  const mem = [];
  let n = 0;
  let queue = Promise.resolve();       // writes go one at a time, in order
  const put = (blob) => {
    const i = ++n;
    if (!dir) { mem.push(blob); return; }
    queue = queue.then(async () => {
      try {
        const fh = await dir.getFileHandle(`${String(i).padStart(6, "0")}.part`, { create: true });
        const w = await fh.createWritable();
        await w.write(blob);
        await w.close();
      } catch (err) {
        /* the disk refused (full, or no OPFS writes here): keep this part in memory instead */
        console.warn("Recording part kept in memory", err);
        mem.push({ i, blob });
      }
    });
  };
  const combine = async () => {
    await queue;
    if (!dir) return new Blob(mem, { type });
    return combineDir(dir, type, mem);
  };
  const drop = async () => {
    await queue;
    if (!dir) return;
    try { await (await (await navigator.storage.getDirectory()).getDirectoryHandle(ROOT)).removeEntry(name, { recursive: true }); } catch { /* already gone */ }
  };
  return { put, combine, drop };
}

/** Every part in a recording's folder, in order, as one Blob that refers to the files on disk. */
async function combineDir(dir, type, spill = []) {
  const parts = [];
  for await (const [k, h] of dir.entries()) {
    if (h.kind === "file" && /^\d+\.part$/.test(k)) parts.push({ i: Number(k.slice(0, 6)), blob: await h.getFile() });
  }
  spill.forEach((s) => s.i && parts.push(s));
  parts.sort((a, b) => a.i - b.i);
  return new Blob(parts.map((p) => p.blob), { type });
}

/**
 * RECORDINGS LEFT ON DISK: a tab that crashed, or was closed mid-film, leaves its parts behind.
 * Each one is offered back as a combined Blob; `save(name)` downloads it, `drop()` deletes it.
 */
export async function leftoverRecordings() {
  const out = [];
  try {
    const top = await (await navigator.storage.getDirectory()).getDirectoryHandle(ROOT);
    for await (const [name, h] of top.entries()) {
      if (h.kind !== "directory") continue;
      const ext = name.split("-")[1] || "webm";
      const blob = await combineDir(h, ext === "mp4" ? "video/mp4" : "video/webm");
      out.push({
        name, ext, when: new Date(Number(name.split("-")[0])), size: blob.size, blob,
        save: (file = `prepbot-recording-${name}.${ext}`) => saveBlob(blob, file),
        drop: () => top.removeEntry(name, { recursive: true }),
      });
    }
  } catch { /* nothing kept */ }
  return out;
}

/** Hand a recorded blob to the user as a file. */
export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** A file name from a film's title: "Simultaneous equations" -> "simultaneous-equations". */
export const fileNameFor = (title, ext) =>
  `${String(title || "prepbot-film").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "prepbot-film"}.${ext}`;
