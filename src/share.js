// What leaves the app: a 1080x1920 picture of any slide, and one 1080x1920 video of the whole thread playing.
// Both come from the same renderer as the screen. Names and message text are hidden unless the reader turns them on.
// A picture holds its own slide and nothing else: what the reader did not pick must not leave with it.
import { Thread, makeCanvas } from "./thread.js";

const W = 1080;
const H = 1920;
const PT = 402;
const SCALE = W / PT;
const FRAME = { w: PT, h: H / SCALE, top: 62, bottom: 28, status: true };
export const HIDDEN = { name: true, text: true };

/**
 * What leaves has no button in it: "Replay" under the card tells the story again, and only in the app. A text that only
 * its writer may read stays behind, also with names turned on:
 * a covered one stands in its place, about as long, and the dates beside it have no hour.
 */
export const leaving = (script) =>
  script.map((s) => {
    const own = s.items.some((x) => Array.isArray(x.me) && x.me.some((p) => p?.own != null));
    const items = s.items.filter((x) => !x.again);
    return {
      ...s,
      items: !own
        ? items
        : items.map((x) =>
            x.stamp
              ? { ...x, stamp: [x.stamp[0], ""] }
              : Array.isArray(x.me)
                ? { ...x, me: x.me.map((p) => (p?.own != null ? { cover: p.cover } : p)) }
                : x,
          ),
    };
  });
const shareThread = (script, o) => new Thread(leaving(script), { ...o, ...FRAME });
/**
 * One slide as a thread of its own, under the two lines every thread starts with. A line right before the card is left
 * out: the card is the answer, and with both the question stands half under the name at the top.
 */
const alone = (script, i) => [
  {
    ...script[i],
    items: [
      ...(i ? script[0].items.filter((x) => x.service || x.stamp).slice(0, 2) : []),
      ...script[i].items
        .filter((x, n, all) => !(x.them != null && all[n + 1]?.card))
        .map((x) => (x.alone ? { ...x, [x.me != null ? "me" : "them"]: x.alone } : x)),
    ],
  },
];

/** Text on a canvas only gets iOS's lighter smoothing while the canvas is in the page, so it sits there unseen. */
function stage() {
  const c = makeCanvas(PT, FRAME.h, SCALE);
  c.canvas.setAttribute("aria-hidden", "true");
  for (const [k, v] of Object.entries({ position: "fixed", left: "-99999px", top: "0" })) c.canvas.style.setProperty(k, v);
  document.body.append(c.canvas);
  return c;
}

/** PNG of slide i as it looks when everything in it has arrived. */
export async function slideImage(script, i, { dark = false, hide = HIDDEN, ...o } = {}) {
  const thread = shareThread(alone(script, i), { ...o, dark, hide });
  const c = stage();
  await thread.ready;
  thread.draw(c, thread.slides[0].done, { scale: SCALE, calm: true, hide, wall: 3.2 });
  const blob = await new Promise((r) => c.canvas.toBlob(r, "image/png"));
  c.canvas.remove();
  return blob;
}

const breathe = () =>
  new Promise((done) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      done();
    };
    c.port2.postMessage(0);
  });

export const canMakeVideo = () => typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined";

/** MP4 (H.264, 30 fps) of the whole thread. It opens on the first question, because the first frame is its thumbnail. */
export async function threadVideo(
  script,
  { dark = false, hide = HIDDEN, fps = 30, pace = 0.8, onProgress = () => {}, signal, ...o } = {},
) {
  const thread = shareThread(script, { ...o, dark, pace, hide });
  const c = stage();
  await thread.ready;
  const config = {
    codec: "avc1.640028",
    width: W,
    height: H,
    bitrate: 9_000_000,
    framerate: fps,
    avc: { format: "avc" },
    latencyMode: "realtime",
    hardwareAcceleration: "prefer-hardware",
  };
  const chunks = [];
  let avcC = null;
  let failed = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      if (meta?.decoderConfig?.description)
        avcC = new Uint8Array(
          ArrayBuffer.isView(meta.decoderConfig.description)
            ? meta.decoderConfig.description.buffer.slice(
                meta.decoderConfig.description.byteOffset,
                meta.decoderConfig.description.byteOffset + meta.decoderConfig.description.byteLength,
              )
            : meta.decoderConfig.description,
        );
      chunks.push({ data, key: chunk.type === "key", at: chunk.timestamp });
    },
    error: (e) => (failed = e),
  });
  try {
    if (!(await VideoEncoder.isConfigSupported(config)).supported) delete config.hardwareAcceleration;
    encoder.configure(config);
    const first = (thread.rows.find((r) => r.kind === "msg")?.t0 ?? 0) + 0.4;
    const total = Math.ceil((thread.end + 1.2 - first) * fps);
    for (let f = 0; f < total; f++) {
      if (failed) throw failed;
      if (signal?.aborted) throw new DOMException("cancelled", "AbortError");
      thread.draw(c, first + f / fps, { scale: SCALE, hide });
      const frame = new VideoFrame(c.canvas, { timestamp: Math.round((f * 1e6) / fps), duration: Math.round(1e6 / fps) });
      encoder.encode(frame, { keyFrame: f % (fps * 2) === 0 });
      frame.close();
      // Let the encoder drain and the page breathe. No timers: a window behind another one only gets them once a second.
      while (encoder.encodeQueueSize > 6) await new Promise((r) => encoder.addEventListener("dequeue", r, { once: true }));
      if (f % 6 === 0) {
        onProgress(f / total);
        await breathe();
      }
    }
    await encoder.flush();
    if (failed) throw failed;
    onProgress(1);
    return new Blob([mp4(chunks, avcC, fps)], { type: "video/mp4" });
  } finally {
    if (encoder.state !== "closed") encoder.close();
    c.canvas.remove();
  }
}

// ---------- a small MP4 writer: one H.264 track, index first so it streams ----------
const u32 = (...n) => {
  const b = new Uint8Array(n.length * 4);
  const v = new DataView(b.buffer);
  n.forEach((x, i) => v.setUint32(i * 4, x >>> 0));
  return b;
};
const u16 = (...n) => {
  const b = new Uint8Array(n.length * 2);
  const v = new DataView(b.buffer);
  n.forEach((x, i) => v.setUint16(i * 2, x & 0xffff));
  return b;
};
const str = (s) => Uint8Array.from(s, (ch) => ch.charCodeAt(0));
function join(parts) {
  const n = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(n);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
const box = (type, ...parts) => {
  const body = join(parts);
  return join([u32(body.length + 8), str(type), body]);
};
const full = (type, flags, ...parts) => box(type, u32(flags), ...parts);
const UNITY = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

export function mp4(chunks, avcC, fps) {
  const n = chunks.length;
  const scale = fps * 512;
  const ms = Math.round((n / fps) * 1000);
  const size = chunks.reduce((a, c) => a + c.data.length, 0);
  const keys = chunks.flatMap((c, i) => (c.key ? [i + 1] : []));
  const avc1 = box(
    "avc1",
    new Uint8Array(6),
    u16(1),
    new Uint8Array(16),
    u16(W, H),
    u32(0x480000, 0x480000, 0),
    u16(1),
    new Uint8Array(32),
    u16(24, 0xffff),
    box("avcC", avcC),
    box("colr", str("nclx"), u16(1, 13, 1), new Uint8Array([0])),
  );
  const moov = (offset) =>
    box(
      "moov",
      full("mvhd", 0, u32(0, 0, 1000, ms, 0x10000), u16(0x100, 0), u32(0, 0), UNITY, new Uint8Array(24), u32(2)),
      box(
        "trak",
        full("tkhd", 3, u32(0, 0, 1, 0, ms, 0, 0), u16(0, 0, 0, 0), UNITY, u32(W << 16, H << 16)),
        box(
          "mdia",
          full("mdhd", 0, u32(0, 0, scale, n * 512), u16(0x55c4, 0)),
          full("hdlr", 0, u32(0), str("vide"), new Uint8Array(12), str("Wrapped\0")),
          box(
            "minf",
            full("vmhd", 1, new Uint8Array(8)),
            box("dinf", full("dref", 0, u32(1), full("url ", 1))),
            box(
              "stbl",
              full("stsd", 0, u32(1), avc1),
              full("stts", 0, u32(1, n, 512)),
              full("stss", 0, u32(keys.length, ...keys)),
              full("stsc", 0, u32(1, 1, n, 1)),
              full("stsz", 0, u32(0, n, ...chunks.map((c) => c.data.length))),
              full("stco", 0, u32(1, offset)),
            ),
          ),
        ),
      ),
    );
  const ftyp = box("ftyp", str("isom"), u32(0x200), str("isomiso2avc1mp41"));
  const head = ftyp.length + moov(0).length + 8;
  return join([ftyp, moov(head), u32(size + 8), str("mdat"), ...chunks.map((c) => c.data)]);
}
