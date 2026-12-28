/* ============================================================================
   PrepBoard — POST /api/whiteboard/turn
   ----------------------------------------------------------------------------
   One tutor turn, streamed as NDJSON (one JSON object per line):
     {type:"start", voice}              voice: may the PrepBot voice be used today
     {type:"beat", beat}                one sentence + its strokes (as many as come)
     {type:"limited", text}             today's board allowance is used up
     {type:"error", text}               nothing could be said
     {type:"done", provider}
   The model's text is turned into beats as it arrives (lib/whiteboard-protocol).
   The model is stopped at the first beat that ASKS — PrepBot then waits for the
   learner — and at once if the learner cuts in (the request closes).
   ========================================================================== */

const express = require("express");
const admin = require("firebase-admin");
const { authenticate } = require("../middleware/auth");
const access = require("../lib/access");
const { createScanner } = require("../lib/whiteboard-protocol");
const { buildSystem, buildUserMessage, cleanInput } = require("../lib/whiteboard-prompt");
const { streamGemini, streamClaude, streamGroq } = require("../lib/ai-stream");
const { startTurn, endTurn } = require("../lib/board-usage");
const { buildMakerPrompt, readModel } = require("../lib/model-maker");
const { guardrail } = require("../lib/guardrails");

const PROVIDERS = [
  { name: "gemini", run: streamGemini, has: () => !!process.env.GEMINI_API_KEY },
  { name: "claude", run: streamClaude, has: () => !!process.env.ANTHROPIC_API_KEY },
  { name: "groq", run: streamGroq, has: () => !!process.env.GROQ_API_KEY },
];

/* Who designs a 3D model, the best first, and how many seconds each may take. A free Gemini key allows
   only some 20 requests a day to the big model; the light one designs well when it may think first
   (about 10 s). A design is kept (boardModels), so it is asked for once and not by every learner. */
const DESIGNERS = [["gemini-3.8-flash", 20], ["gemini-3.5-flash-lite", 24], ["groq", 12]];
async function design(who, prompt, ms) {
  const signal = AbortSignal.timeout(ms);
  if (who === "groq") {
    if (!process.env.GROQ_API_KEY) return null;
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", signal, headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, body: JSON.stringify({ model: "openai/gpt-oss-120b", max_completion_tokens: 5500, temperature: 0.4, messages: [{ role: "user", content: prompt }] }) });
    if (!r.ok) return null;
    const j = await r.json();
    return { made: readModel(j.choices?.[0]?.message?.content), tokens: j.usage?.total_tokens || 0 };
  }
  if (!process.env.GEMINI_API_KEY) return null;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${who}:generateContent`, { method: "POST", signal, headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 12000, responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "medium" } } }) });
  if (!r.ok) return null;
  const j = await r.json();
  return { made: readModel((j.candidates?.[0]?.content?.parts || []).filter((x) => !x.thought).map((x) => x.text || "").join("")), tokens: j.usageMetadata?.totalTokenCount || 0 };
}
const kept = (title) => admin.firestore().collection("boardModels").doc(title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "none");

module.exports = function () {
  const router = express.Router();

  router.post("/turn", authenticate, async (req, res) => {
    const verdict = await access.canUse(req, "whiteboard");
    if (!verdict.allowed) {
      const premium = verdict.reason === "premium-required";
      return res.status(premium ? 402 : 403).json({
        error: premium ? "premium_required" : "feature_disabled",
        premiumRequired: premium,
        reason: verdict.reason,
      });
    }

    const input = cleanInput(req.body);
    if (!input.learner) return res.status(400).json({ error: "Say something to PrepBot first." });

    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    if (res.flushHeaders) res.flushHeaders();
    const write = (o) => { try { res.write(JSON.stringify(o) + "\n"); } catch (_) {} };

    const safe = guardrail(input.learner);
    if (safe) {
      write({ type: "start", voice: true });
      write({ type: "beat", beat: { ask: safe, do: [] } });
      write({ type: "done", provider: "guardrail" });
      return res.end();
    }

    const uid = req.user?.uid;
    const email = req.user?.email;
    const allowance = await startTurn(uid, email);
    if (!allowance.ok) {
      write({ type: "limited", text: "That's all the board time for today. Come back tomorrow and we'll carry on from here." });
      write({ type: "done", provider: null });
      return res.end();
    }
    write({ type: "start", voice: allowance.voice, turnsLeft: Number.isFinite(allowance.turnsLeft) ? allowance.turnsLeft : null });

    const ctrl = new AbortController();
    let closed = false;
    res.on("close", () => { closed = true; ctrl.abort(); });

    const system = buildSystem({ grade: input.grade, style: input.style });
    const messages = [{ role: "user", content: buildUserMessage(input) }];
    const scanner = createScanner({ noAsk: input.style === "lecture" && !/\bquiz\b|give me a clue/i.test(input.learner) });
    let sent = 0, spoken = 0, tokens = 0, provider = null;
    const told = []; // the beats so far, in case the writing breaks off and has to be carried on

    const onDelta = (text) => {
      for (const beat of scanner.push(text)) {
        sent++;
        spoken += (beat.say || beat.ask || "").length;
        told.push(beat);
        write({ type: "beat", beat });
      }
      if (scanner.stopped) ctrl.abort(); // asked, or enough: stop the model writing
    };

    for (const p of PROVIDERS) {
      if (closed || sent) break;
      if (!p.has()) continue;
      try {
        const out = await p.run({ system, messages, maxTokens: 2000, temperature: 0.55, signal: ctrl.signal, onDelta });
        tokens += out?.tokens || 0;
        provider = p.name;
      } catch (e) {
        if (e?.name === "AbortError" || ctrl.signal.aborted) {
          provider = provider || p.name;
          break; // stopped on purpose (asked / cut in)
        }
        console.warn(`[whiteboard] ${p.name} failed:`, e?.status || "", e?.message || e);
        if (sent) break; // it had started talking: don't switch voices mid-turn
      }
    }

    /* BROKEN OFF: a model or a network that stops in the middle of a turn left the learner with half
       a lesson and no word about it. The same teacher is asked to carry on from the next beat. */
    for (let tries = 0; tries < 2 && sent && !closed && !scanner.stopped && (scanner.broken || (sent < 3 && input.style !== "lecture")); tries++) {
      scanner.again();
      const more = [...messages, { role: "assistant", content: told.map((b) => JSON.stringify(b)).join("\n") },
        { role: "user", content: "Your writing broke off there. Carry on with the very next beat, in the same format, and finish the turn as you meant to. Do not repeat or greet." }];
      const had = sent;
      for (const p of PROVIDERS) {
        if (closed || sent > had) break;
        if (!p.has()) continue;
        try {
          const out = await p.run({ system, messages: more, maxTokens: 2000, temperature: 0.55, signal: ctrl.signal, onDelta });
          tokens += out?.tokens || 0;
        } catch (e) {
          if (e?.name === "AbortError" || ctrl.signal.aborted) break;
          console.warn(`[whiteboard] ${p.name} could not carry on:`, e?.status || "", e?.message || e);
        }
      }
      if (sent === had) break;
    }

    if (!closed) {
      for (const beat of scanner.end()) {
        sent++;
        spoken += (beat.say || beat.ask || "").length;
        write({ type: "beat", beat });
      }
      if (!sent) write({ type: "error", text: "Sorry, I couldn't get my thoughts on the board just now. Please ask me again." });
      write({ type: "done", provider });
      res.end();
    }
    /* count it — the model was billed even if the learner left */
    endTurn(uid, email, { tokens: tokens || Math.round(spoken / 3), chars: spoken });
  });

  /* POST /api/whiteboard/model — design a 3D model of something the library does
     not have. Answers { title, parts, simplified }: clues, made safe and turned
     into formulas in the browser (prepbot-board/js/board/build3d.js). */
  router.post("/model", authenticate, async (req, res) => {
    const verdict = await access.canUse(req, "whiteboard");
    if (!verdict.allowed) return res.status(403).json({ error: "feature_disabled" });
    const title = String(req.body?.title || "").replace(/[^\p{L}\p{N} ,'()-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    if (title.length < 3 || guardrail(title)) return res.status(400).json({ error: "what model?" });
    try {
      const old = await kept(title).get();
      /* one by the light model is asked for again after two weeks: the big one may be free by then */
      if (old.exists && (old.data().by === DESIGNERS[0][0] || Date.now() - old.data().at < 14 * 864e5)) { const { title: t, parts, simplified } = JSON.parse(old.data().model); return res.json({ title: t, parts, simplified }); }
    } catch (_) { /* nothing kept: design it */ }
    const uid = req.user?.uid, email = req.user?.email;
    if (!(await startTurn(uid, email)).ok) return res.status(429).json({ error: "limited" });
    const prompt = buildMakerPrompt(title);
    let tokens = 0;
    for (const [who, seconds] of DESIGNERS) {
      try {
        const out = await design(who, prompt, seconds * 1000);
        tokens += out?.tokens || 0;
        if (!out?.made) continue;
        endTurn(uid, email, { tokens });
        if (who !== "groq" && out.made.parts.length >= 8) await kept(title).set({ model: JSON.stringify(out.made), by: who, at: Date.now() }).catch(() => {});
        return res.json(out.made);
      } catch (e) { console.warn(`[whiteboard] model by ${who}:`, e?.name || e); }
    }
    endTurn(uid, email, { tokens });
    res.status(502).json({ error: "could not design it" });
  });

  /* POST /api/whiteboard/locate — where are these parts on this picture?
     Gemini looks at the generated picture and answers with a 0–1 spot for
     each part it can see; a part it cannot find is left out (no label). */
  router.post("/locate", authenticate, async (req, res) => {
    const verdict = await access.canUse(req, "whiteboard");
    if (!verdict.allowed) return res.status(403).json({ error: "feature_disabled" });
    const image = typeof req.body?.image === "string" ? req.body.image.replace(/^data:[^,]+,/, "") : "";
    const parts = (Array.isArray(req.body?.parts) ? req.body.parts : []).slice(0, 8).map((p) => String(p).slice(0, 40)).filter(Boolean);
    if (!image || image.length > 3_000_000 || !parts.length) return res.status(400).json({ error: "image and parts needed" });
    const key = process.env.GEMINI_API_KEY;
    if (!key) return res.status(503).json({ error: "not configured" });
    const ask = `This is an illustration of ${String(req.body?.about || "a school topic").slice(0, 200)}. For each of these parts, give the point at the CENTRE of where it appears in the picture, as fractions of the image width and height (0 to 1, from the top-left corner). Leave out any part that is not clearly visible. Parts: ${parts.join("; ")}. Answer only JSON: {"<part>":[x,y],...}`;
    const body = JSON.stringify({
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/jpeg", data: image } }, { text: ask }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 400, responseMimeType: "application/json" },
    });
    const { GEMINI_MODELS } = require("../ai-models");
    for (const url of GEMINI_MODELS) {
      try {
        const r = await fetch(`${url}?key=${key}`, { method: "POST", headers: { "Content-Type": "application/json" }, body });
        if (!r.ok) continue;
        const j = await r.json();
        const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
        const raw = JSON.parse(text.replace(/```(?:json)?/g, "").trim() || "{}");
        const spots = {};
        for (const p of parts) {
          const v = raw[p] || raw[Object.keys(raw).find((k) => k.toLowerCase() === p.toLowerCase())];
          if (Array.isArray(v) && v.length === 2 && v.every((n) => Number.isFinite(+n) && +n >= 0 && +n <= 1)) spots[p] = [+v[0], +v[1]];
        }
        return res.json({ spots });
      } catch (_) { /* next model */ }
    }
    res.json({ spots: {} });
  });

  /* POST /api/whiteboard/read — the words on a photographed or scanned page.
     A PDF with real text is read in the browser; this is for pages that are
     only pictures (a scan, a phone photo of homework). Up to 3 pages. */
  router.post("/read", authenticate, async (req, res) => {
    const verdict = await access.canUse(req, "whiteboard");
    if (!verdict.allowed) return res.status(403).json({ error: "feature_disabled" });
    const images = (Array.isArray(req.body?.images) ? req.body.images : []).slice(0, 3)
      .map((s) => (typeof s === "string" ? s.replace(/^data:[^,]+,/, "") : "")).filter((s) => s && s.length < 1_400_000);
    if (!images.length) return res.status(400).json({ error: "images needed" });
    const key = process.env.GEMINI_API_KEY;
    if (!key) return res.status(503).json({ error: "not configured" });
    const ask = "These are pages a school learner uploaded (notes, a worksheet, homework or a textbook page). Write out ALL the text on them, in reading order, exactly as written, keeping question numbers. Write maths in plain linear form (x^2, (a+b)/c, sqrt(x)). Where there is a diagram, picture, graph or table, describe it in one or two lines in [square brackets]. Output only the transcription.";
    const body = JSON.stringify({
      contents: [{ role: "user", parts: [...images.map((data) => ({ inlineData: { mimeType: "image/jpeg", data } })), { text: ask }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 4000 },
    });
    const { GEMINI_MODELS } = require("../ai-models");
    for (const url of GEMINI_MODELS) {
      try {
        const r = await fetch(`${url}?key=${key}`, { method: "POST", headers: { "Content-Type": "application/json" }, body });
        if (!r.ok) continue;
        const j = await r.json();
        const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
        if (text) return res.json({ text: text.slice(0, 12000) });
      } catch (_) { /* next model */ }
    }
    res.status(502).json({ error: "could not read the pages" });
  });

  return router;
};
