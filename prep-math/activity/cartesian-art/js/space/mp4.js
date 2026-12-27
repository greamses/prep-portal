/* An MP4 file around H.264 frames that the browser has already compressed (VideoEncoder).
   One picture track, every frame equally long, and a sound track (AAC) when there is sound, the two laid
   down a second at a time. The index comes first, so the clip starts playing before all of it has arrived. */
const bytes = (...n) => Uint8Array.from(n);
const u16 = (n) => bytes(n >> 8, n);
const u32 = (n) => bytes(n >>> 24, n >>> 16, n >>> 8, n);
const word = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const zeros = (n) => new Uint8Array(n);
function join(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const box = (type, ...parts) => { const inside = join(parts); return join([u32(inside.length + 8), word(type), inside]); };
const full = (type, flags, ...parts) => box(type, u32(flags), ...parts);
const many = (list) => { const out = new Uint8Array(4 * list.length), v = new DataView(out.buffer); list.forEach((n, i) => v.setUint32(4 * i, n)); return out; };
const upright = join([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32));

/** How the encoder turned the page's colours into its own, so that players turn them back alike. */
function colours(space) {
  if (!space?.matrix) return zeros(0);
  const primaries = { bt709: 1, bt470bg: 5, smpte170m: 6 }[space.primaries] || 2;
  const transfer = { bt709: 1, smpte170m: 6, "iec61966-2-1": 13 }[space.transfer] || 2;
  const matrix = { bt709: 1, bt470bg: 5, smpte170m: 6 }[space.matrix] || 2;
  return box("colr", word("nclx"), u16(primaries), u16(transfer), u16(matrix), bytes(space.fullRange ? 128 : 0));
}

const own = (d) => (ArrayBuffer.isView(d) ? new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)) : new Uint8Array(d));

/** What AAC needs said about it, as MPEG-4 descriptors inside one another. */
function esds(description) {
  const say = (tag, ...parts) => { const inside = join(parts); return join([bytes(tag, 0x80, 0x80, 0x80, inside.length), inside]); };
  return full("esds", 0, say(3, u16(2), bytes(0), say(4, bytes(0x40, 0x15, 0, 0, 0), u32(192000), u32(160000), say(5, description)), say(6, bytes(2))));
}

/** frames: [{ data, key }] in order; config: the encoder's own decoderConfig.
    sound, if any: { frames: [{ data }], config, rate }, 1024 samples to a frame. */
export function mp4({ frames, config, width, height, fps, sound }) {
  const scale = 30000, each = Math.round(scale / fps), long = each * frames.length;
  const kind = box("ftyp", word("isom"), u32(512), word("isomiso2avc1mp41"));
  const tracks = [{
    frames, each, scale, long, head: full("vmhd", 1, zeros(8)), type: "vide", name: "Video", size: [width, height], loud: 0,
    entry: box("avc1", zeros(6), u16(1), zeros(16), u16(width), u16(height), u32(0x480000), u32(0x480000), zeros(4), u16(1), zeros(32), u16(24), u16(0xffff),
      box("avcC", own(config.description)), colours(config.colorSpace)),
    more: [full("stss", 0, u32(frames.filter((f) => f.key).length), many(frames.flatMap((f, i) => (f.key ? [i + 1] : []))))],
  }];
  if (sound) tracks.push({
    frames: sound.frames, each: 1024, scale: sound.rate, long: Math.round((sound.frames.length * 1024 * scale) / sound.rate), head: full("smhd", 0, zeros(4)), type: "soun", name: "Sound", size: [0, 0], loud: 256,
    entry: box("mp4a", zeros(6), u16(1), zeros(8), u16(2), u16(16), zeros(4), u32(sound.rate * 65536), esds(own(sound.config.description))), more: [],
  });
  // a second of pictures, a second of sound, and so on; all in one piece when there is no sound
  const laid = [];
  for (const t of tracks) Object.assign(t, { chunks: [], at: 0 });
  for (let s = 1; tracks.some((t) => t.at < t.frames.length); s++) for (const t of tracks) {
    const until = sound ? Math.min(t.frames.length, Math.ceil((s * t.scale) / t.each)) : t.frames.length;
    if (until <= t.at) continue;
    const part = t.frames.slice(t.at, until), bytesIn = part.reduce((n, f) => n + f.data.length, 0);
    t.chunks.push({ count: part.length, from: laid.reduce((n, c) => n + c.bytesIn, 0) });
    laid.push({ part, bytesIn });
    t.at = until;
  }
  const index = (start) => box("moov",
    full("mvhd", 0, zeros(8), u32(scale), u32(Math.max(...tracks.map((t) => t.long))), u32(0x10000), u16(256), zeros(10), upright, zeros(24), u32(tracks.length + 1)),
    ...tracks.map((t, n) => box("trak",
      full("tkhd", 3, zeros(8), u32(n + 1), zeros(4), u32(t.long), zeros(12), u16(t.loud), zeros(2), upright, u32(t.size[0] * 65536), u32(t.size[1] * 65536)),
      box("mdia",
        full("mdhd", 0, zeros(8), u32(t.scale), u32(t.each * t.frames.length), u16(0x55c4), zeros(2)),
        full("hdlr", 0, zeros(4), word(t.type), zeros(12), word(t.name), zeros(1)),
        box("minf",
          t.head,
          box("dinf", full("dref", 0, u32(1), full("url ", 1))),
          box("stbl",
            full("stsd", 0, u32(1), t.entry),
            full("stts", 0, u32(1), u32(t.frames.length), u32(t.each)),
            ...t.more,
            full("stsc", 0, u32(t.chunks.length), many(t.chunks.flatMap((c, i) => [i + 1, c.count, 1]))),
            full("stsz", 0, u32(0), u32(t.frames.length), many(t.frames.map((f) => f.data.length))),
            full("stco", 0, u32(t.chunks.length), many(t.chunks.map((c) => start + c.from)))))))));
  const start = kind.length + index(0).length + 8;
  const size = laid.reduce((n, c) => n + c.bytesIn, 0);
  return new Blob([kind, index(start), u32(size + 8), word("mdat"), ...laid.flatMap((c) => c.part.map((f) => f.data))], { type: "video/mp4" });
}
