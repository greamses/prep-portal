/* An MP4 file around H.264 frames that the browser has already compressed (VideoEncoder).
   One picture track, every frame equally long, no sound. The index comes before the pictures, so
   the clip starts playing before all of it has arrived. */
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

/** frames: [{ data, key }] in order; config: the encoder's own decoderConfig. */
export function mp4({ frames, config, width, height, fps }) {
  const scale = 30000, each = Math.round(scale / fps), long = each * frames.length;
  const description = new Uint8Array(ArrayBuffer.isView(config.description) ? config.description.buffer.slice(config.description.byteOffset, config.description.byteOffset + config.description.byteLength) : config.description);
  const kind = box("ftyp", word("isom"), u32(512), word("isomiso2avc1mp41"));
  const index = (start) => box("moov",
    full("mvhd", 0, zeros(8), u32(scale), u32(long), u32(0x10000), u16(256), zeros(10), upright, zeros(24), u32(2)),
    box("trak",
      full("tkhd", 3, zeros(8), u32(1), zeros(4), u32(long), zeros(16), upright, u32(width * 65536), u32(height * 65536)),
      box("mdia",
        full("mdhd", 0, zeros(8), u32(scale), u32(long), u16(0x55c4), zeros(2)),
        full("hdlr", 0, zeros(4), word("vide"), zeros(12), word("Video"), zeros(1)),
        box("minf",
          full("vmhd", 1, zeros(8)),
          box("dinf", full("dref", 0, u32(1), full("url ", 1))),
          box("stbl",
            full("stsd", 0, u32(1), box("avc1", zeros(6), u16(1), zeros(16), u16(width), u16(height), u32(0x480000), u32(0x480000), zeros(4), u16(1), zeros(32), u16(24), u16(0xffff),
              box("avcC", description), colours(config.colorSpace))),
            full("stts", 0, u32(1), u32(frames.length), u32(each)),
            full("stss", 0, u32(frames.filter((f) => f.key).length), many(frames.flatMap((f, i) => (f.key ? [i + 1] : [])))),
            full("stsc", 0, u32(1), u32(1), u32(frames.length), u32(1)),
            full("stsz", 0, u32(0), u32(frames.length), many(frames.map((f) => f.data.length))),
            full("stco", 0, u32(1), u32(start)))))));
  const start = kind.length + index(0).length + 8;
  const size = frames.reduce((n, f) => n + f.data.length, 0);
  return new Blob([kind, index(start), u32(size + 8), word("mdat"), ...frames.map((f) => f.data)], { type: "video/mp4" });
}
