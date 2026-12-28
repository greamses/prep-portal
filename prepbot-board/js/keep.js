/* PrepBoard — boards kept on this device, so that closing the page loses nothing.
   One list for each person (a shared computer keeps them apart), the newest first.
   A board is just its ops and what was said, so it is small and drawn again at once. */
const MOST = 8;
const SKIP = new Set(["picture", "tool", "suggest", "move"]); // made anew each time, or of the moment

export function boardKeeper(who = () => "") {
  const key = () => `pb-boards:${who() || "guest"}`;
  const all = () => { try { const v = JSON.parse(localStorage.getItem(key()) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
  const put = (list) => {
    /* a full store: let the oldest go until it fits */
    for (let l = list.slice(0, MOST); l.length; l = l.slice(0, -1)) { try { localStorage.setItem(key(), JSON.stringify(l)); return; } catch { /* smaller */ } }
  };
  return {
    list: all,
    save({ id, topic, pages, transcript }) {
      const kept = pages.map((p) => p.filter((o) => !SKIP.has(o.op)));
      if (!id || !topic || !kept.flat().length) return;
      put([{ id, topic: topic.slice(0, 120), at: Date.now(), pages: kept, transcript: transcript.slice(-40) }, ...all().filter((b) => b.id !== id)]);
    },
    drop(id) { const l = all().filter((b) => b.id !== id); if (l.length) put(l); else try { localStorage.removeItem(key()); } catch { /* nothing kept */ } },
  };
}
