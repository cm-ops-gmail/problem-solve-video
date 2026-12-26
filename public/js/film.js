/* The MP4, made in the browser: every frame is photographed (raster.js), the browser's own encoder packs it (WebCodecs).
 * Film.make({project, workspace, durs, audio, fps}, job) -> {url, dur};  Film.sheet(docs, list) -> {faults, jpg} */
(function (root) {
  "use strict";
  const W = 1080, H = 1920;
  async function room(w, h) { // a quiet page of its own, like the one the local server photographs
    const f = document.createElement("iframe"); f.style.cssText = `position:fixed;left:-9000px;top:0;width:${w}px;height:${h}px;border:0;visibility:visible`; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; f.src = "/render.html";
    await new Promise((ok, no) => { f.onload = ok; f.onerror = no; document.body.appendChild(f); }); return f;
  }
  const stopped = (job) => { if (job.cancelled) throw new Error("বাতিল করা হয়েছে"); };
  async function sound(url) { const b = await (await fetch(url)).arrayBuffer(); return new OfflineAudioContext(1, 1, 48000).decodeAudioData(b); }
  async function make(b, job) {
    if (!root.VideoEncoder) throw new Error("এই ব্রাউজারে ভিডিও বানানো যায় না। কম্পিউটারের Chrome বা Edge-এ খোলো।");
    const fps = b.fps === 60 ? 60 : 30, f = await room(W, H); let ve, ae;
    try {
      job.stage = "ছবি আঁকছি"; const win = f.contentWindow, total = await win.start(b.project, b.workspace || {}, b.durs || {}), frames = Math.max(1, Math.round(total * fps)), M = root.Mp4Muxer;
      const pick = async (list, E) => { for (const c of list) if ((await E.isConfigSupported(c).catch(() => ({}))).supported) return c; return null; };
      const base = { width: W, height: H, bitrate: fps === 60 ? 12e6 : 8e6, framerate: fps }, vc = await pick(["avc1.64002a", "avc1.4d002a", "avc1.42002a"].flatMap((codec) => [{ ...base, codec, hardwareAcceleration: "prefer-hardware" }, { ...base, codec }]), VideoEncoder);
      if (!vc) throw new Error("এই ব্রাউজার MP4 (H.264) বানাতে পারে না। Chrome বা Edge-এ খোলো।");
      const pcm = b.audio ? await sound(b.audio) : null, ac = pcm && root.AudioEncoder ? await pick([{ codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 1, bitrate: 192000 }, { codec: "opus", sampleRate: 48000, numberOfChannels: 1, bitrate: 128000 }], AudioEncoder) : null;
      if (pcm && !ac) throw new Error("এই ব্রাউজার ভিডিওতে শব্দ বসাতে পারে না। Chrome বা Edge-এ খোলো।");
      const target = new M.ArrayBufferTarget(), mux = new M.Muxer({ target, fastStart: "in-memory", video: { codec: "avc", width: W, height: H, frameRate: fps }, ...(ac ? { audio: { codec: ac.codec === "opus" ? "opus" : "aac", sampleRate: 48000, numberOfChannels: 1 } } : {}) });
      let bad = null; const no = (e) => (bad = bad || e);
      if (ac) { // the sound goes in first: it is quick, and a missing sound shows at once
        ae = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: no }); ae.configure(ac); const d = pcm.getChannelData(0), n = Math.min(d.length, Math.round((frames / fps) * 48000));
        for (let i = 0; i < n; i += 4800) { const x = d.slice(i, Math.min(n, i + 4800)), a = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: x.length, numberOfChannels: 1, timestamp: Math.round((i / 48000) * 1e6), data: x }); ae.encode(a); a.close(); } await ae.flush(); if (bad) throw bad;
      }
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d", { alpha: false }), cam = await root.Raster.camera(win, win.document.getElementById("stage"), W, H);
      ve = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: no }); ve.configure(vc); job.frames = frames; job.done = 0; job.t0 = Date.now();
      for (let i = 0; i < frames; i++) {
        stopped(job); if (bad) throw bad; if (win.reel.clips) await win.reel.frame(i / fps); else win.reel.seek(i / fps); await cam.shoot(g);
        const v = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) }); ve.encode(v, { keyFrame: i % (fps * 2) === 0 }); v.close(); job.done++;
        if (ve.encodeQueueSize > 8) await new Promise((ok) => { const go = () => (ve.encodeQueueSize > 4 && ve.state === "configured" ? null : (ve.removeEventListener("dequeue", go), ok())); ve.addEventListener("dequeue", go); go(); });
      }
      job.stage = "ফাইল বানাচ্ছি"; await ve.flush(); if (bad) throw bad; mux.finalize(); return { url: URL.createObjectURL(new Blob([target.buffer], { type: "video/mp4" })), dur: frames / fps };
    } finally { for (const e of [ve, ae]) if (e && e.state !== "closed") e.close(); f.remove(); }
  }
  async function sheet(docs, list, signal) {
    const h = Math.ceil(list.length / 3) * 442, f = await room(1546, h); try {
      const win = f.contentWindow, faults = await win.Drawn.sheet(list.map((x, i) => ({ doc: docs[i], hero: x.hero, secs: x.secs }))); if (signal && signal.aborted) throw new Error("বাতিল করা হয়েছে");
      const cv = document.createElement("canvas"); cv.width = 1546; cv.height = h; const g = cv.getContext("2d", { alpha: false }); await (await root.Raster.camera(win, win.document.body.firstElementChild, 1546, h)).shoot(g); return { faults: JSON.parse(JSON.stringify(faults)), jpg: cv.toDataURL("image/jpeg", 0.82).split(",")[1] };
    } finally { f.remove(); }
  }
  root.Film = { make, sheet };
})(window);
