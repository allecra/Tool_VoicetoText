/* Lõi ghi chữ cuộc họp: nghe âm thanh (tab, màn hình, micro), cắt đoạn ở chỗ ngừng nói,
   gửi từng đoạn tới dịch vụ chuyển giọng nói thành chữ bằng khoá API của chính người dùng.
   Dùng chung cho trang hop.html và tiện ích trình duyệt. */
(function (root) {
  const TARGET_RATE = 16000;

  const PROVIDERS = {
    groq: { name: 'Groq (có gói miễn phí)', url: 'https://api.groq.com/openai/v1/audio/transcriptions', models: ['whisper-large-v3-turbo', 'whisper-large-v3'], keyUrl: 'https://console.groq.com/keys' },
    openai: { name: 'OpenAI (trả phí)', url: 'https://api.openai.com/v1/audio/transcriptions', models: ['gpt-4o-mini-transcribe', 'gpt-4o-transcribe', 'whisper-1'], keyUrl: 'https://platform.openai.com/api-keys' },
    custom: { name: 'Máy chủ riêng (chuẩn OpenAI)', url: '', models: ['whisper-1'], keyUrl: '' }
  };

  const DEFAULTS = { provider: 'groq', key: '', model: 'whisper-large-v3-turbo', endpoint: '', language: 'vi', maxSec: 15, includeMic: true };

  /* Câu Whisper hay "bịa" ra khi đoạn âm thanh gần như im lặng. */
  const HALLU = [
    /hãy\s+(subscribe|đăng\s*ký)/i, /đăng\s*ký\s+kênh/i, /cảm\s+ơn\s+(các\s+bạn|quý\s+vị)\s+đã\s+(theo\s+dõi|xem|lắng\s+nghe)/i,
    /hẹn\s+gặp\s+lại\s+(các\s+bạn\s+)?(trong|ở)\s+(những\s+)?(video|tập)/i, /ghiền\s+mì\s+gõ/i, /like\s+(và|and)\s+share/i,
    /^(thank you( for watching)?|thanks for watching)[.!]?$/i, /^\W*(nhạc|music|♪+)\W*$/i, /subtitles?\s+by/i, /amara\.org/i
  ];
  function isHallucination(t) { const s = t.trim(); return !s || (s.length < 90 && HALLU.some(r => r.test(s))); }

  function encodeWav(samples, rate) {
    const buf = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
    v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, samples.length * 2, true);
    for (let i = 0, o = 44; i < samples.length; i++, o += 2) { const s = Math.max(-1, Math.min(1, samples[i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7FFF, true); }
    return new Blob([buf], { type: 'audio/wav' });
  }

  function downsample(input, fromRate) {
    if (fromRate === TARGET_RATE) return input;
    const ratio = fromRate / TARGET_RATE, out = new Float32Array(Math.floor(input.length / ratio));
    for (let i = 0; i < out.length; i++) {
      const a = Math.floor(i * ratio), b = Math.min(input.length, Math.floor((i + 1) * ratio));
      let s = 0; for (let j = a; j < b; j++) s += input[j]; out[i] = s / Math.max(1, b - a);
    }
    return out;
  }

  /* Một nguồn âm thanh = một bộ cắt đoạn riêng, để biết câu nào của "Bạn", câu nào của "Cuộc họp". */
  class Chunker {
    constructor(label, rate, opts, onChunk, onLevel) {
      this.label = label; this.rate = rate; this.opts = opts; this.onChunk = onChunk; this.onLevel = onLevel;
      this.parts = []; this.len = 0; this.voiced = 0; this.silentTail = 0; this.firstVoiceAt = 0; this.floor = 0.004;
    }
    push(block) {
      const pcm = downsample(block, this.rate);
      let sum = 0; for (let i = 0; i < pcm.length; i++) sum += pcm[i] * pcm[i];
      const rms = Math.sqrt(sum / Math.max(1, pcm.length)), dt = pcm.length / TARGET_RATE;
      this.floor = rms < this.floor ? this.floor * 0.9 + rms * 0.1 : this.floor * 0.999 + rms * 0.001;
      const speech = rms > Math.max(0.008, this.floor * 3);
      this.onLevel && this.onLevel(this.label, Math.min(1, rms * 8), speech);
      if (speech) { if (!this.voiced) this.firstVoiceAt = Date.now() - dt * 1000; this.voiced += dt; this.silentTail = 0; }
      else this.silentTail += dt;
      this.parts.push(pcm); this.len += dt;
      if (!this.voiced && this.len > 1.5) { const keep = this.parts.slice(-3); this.parts = keep; this.len = keep.reduce((s, p) => s + p.length, 0) / TARGET_RATE; return; }
      if ((this.len >= 4 && this.voiced > 0 && this.silentTail >= 0.6) || this.len >= this.opts.maxSec) this.flush();
    }
    flush() {
      if (this.len && this.voiced >= 0.4) {
        const all = new Float32Array(this.parts.reduce((s, p) => s + p.length, 0));
        let o = 0; for (const p of this.parts) { all.set(p, o); o += p.length; }
        this.onChunk({ label: this.label, t: Math.round(this.firstVoiceAt || Date.now()), wav: encodeWav(all, TARGET_RATE), sec: this.len });
      }
      this.parts = []; this.len = 0; this.voiced = 0; this.silentTail = 0; this.firstVoiceAt = 0;
    }
  }

  class MeetingTranscriber {
    /* opts: settings (xem DEFAULTS), workletUrl, onEntry({t,text,src}), onStatus(msg, warn), onLevel(label, level, speech), fetchFn */
    constructor(opts) {
      this.o = opts; this.s = Object.assign({}, DEFAULTS, opts.settings || {});
      this.queue = []; this.busy = false; this.running = false; this.recent = ''; this.nodes = []; this.chunkers = [];
    }
    /* sources: [{stream, label, monitor}] — monitor=true thì phát lại âm thanh ra loa (cần khi bắt tab bằng tiện ích). */
    async start(sources) {
      const p = PROVIDERS[this.s.provider] || PROVIDERS.custom;
      this.url = this.s.provider === 'custom' ? this.s.endpoint : p.url;
      if (!this.url) throw new Error('Chưa có địa chỉ máy chủ chuyển giọng nói.');
      if (this.s.provider !== 'custom' && !this.s.key) throw new Error('Chưa có khoá API.');
      this.ctx = new (root.AudioContext || root.webkitAudioContext)();
      await this.ctx.audioWorklet.addModule(this.o.workletUrl);
      const mute = this.ctx.createGain(); mute.gain.value = 0; mute.connect(this.ctx.destination);
      for (const src of sources) {
        const node = this.ctx.createMediaStreamSource(src.stream);
        if (src.monitor) node.connect(this.ctx.destination);
        const tap = new AudioWorkletNode(this.ctx, 'pcm-tap');
        const ch = new Chunker(src.label, this.ctx.sampleRate, this.s, c => this.enqueue(c), this.o.onLevel);
        tap.port.onmessage = e => { if (this.running) ch.push(e.data); };
        node.connect(tap); tap.connect(mute);
        this.nodes.push(node, tap); this.chunkers.push(ch);
      }
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      this.running = true; this.startedAt = Date.now();
      this.status('Đang nghe. Chữ sẽ hiện sau mỗi câu nói (chậm vài giây).');
    }
    async stop() {
      if (!this.running) return;
      this.running = false;
      for (const c of this.chunkers) c.flush();
      for (const n of this.nodes) { try { n.disconnect(); } catch (e) {} }
      this.nodes = []; this.chunkers = [];
      this.status('Đang ghi nốt phần cuối…');
      while (this.busy || this.queue.length) await new Promise(r => setTimeout(r, 200));
      try { await this.ctx.close(); } catch (e) {}
      this.status('Đã dừng.');
    }
    status(m, warn) { this.o.onStatus && this.o.onStatus(m, warn); }
    enqueue(c) { this.queue.push(c); this.pump(); }
    async pump() {
      if (this.busy) return; this.busy = true;
      while (this.queue.length) {
        const c = this.queue[0];
        try {
          const text = await this.transcribe(c);
          this.queue.shift();
          if (text && !isHallucination(text)) {
            this.recent = (this.recent + ' ' + text).slice(-220);
            this.o.onEntry && this.o.onEntry({ t: c.t, text: text.trim(), src: c.label });
          }
        } catch (e) {
          if (e.retryIn) { this.status('Dịch vụ đang giới hạn lượt gọi, chờ ' + Math.round(e.retryIn / 1000) + ' giây rồi gửi tiếp…', true); await new Promise(r => setTimeout(r, e.retryIn)); continue; }
          this.queue.shift();
          this.status(e.message, true);
          if (e.fatal) { this.queue = []; this.running = false; this.o.onFatal && this.o.onFatal(e); }
        }
      }
      this.busy = false;
      if (this.running) this.status('Đang nghe. Chữ sẽ hiện sau mỗi câu nói (chậm vài giây).');
    }
    async transcribe(c) {
      const fd = new FormData();
      fd.append('file', c.wav, 'doan.wav');
      fd.append('model', this.s.model);
      if (this.s.language && this.s.language !== 'auto') fd.append('language', this.s.language);
      fd.append('response_format', 'json');
      fd.append('temperature', '0');
      if (this.recent) fd.append('prompt', this.recent);
      const headers = {}; if (this.s.key) headers.Authorization = 'Bearer ' + this.s.key;
      let res;
      try { res = await (this.o.fetchFn || fetch)(this.url, { method: 'POST', headers, body: fd }); }
      catch (e) { const err = new Error('Không gửi được âm thanh tới dịch vụ (mất mạng, hoặc trình duyệt chặn gọi thẳng từ trang web). Thử lại, hoặc dùng bản tiện ích trình duyệt.'); throw err; }
      if (res.status === 401 || res.status === 403) { const e = new Error('Khoá API không đúng hoặc không có quyền. Kiểm tra lại khoá trong phần Cài đặt.'); e.fatal = true; throw e; }
      if (res.status === 429) { const ra = parseFloat(res.headers.get('retry-after')); const e = new Error('Giới hạn lượt gọi'); e.retryIn = (isFinite(ra) ? ra : 20) * 1000; throw e; }
      if (!res.ok) { let m = ''; try { m = (await res.json()).error.message; } catch (e) {} throw new Error('Dịch vụ báo lỗi ' + res.status + (m ? ': ' + m : '') + '. Đoạn này bị bỏ qua.'); }
      const j = await res.json();
      return (j.text || '').trim();
    }
  }

  root.NTCMeeting = { MeetingTranscriber, PROVIDERS, DEFAULTS, isHallucination, encodeWav, _Chunker: Chunker };
})(typeof self !== 'undefined' ? self : window);
