/* Trang chính: bấm nút, nói, chữ hiện ra. */
(function () {
  const $ = id => document.getElementById(id);
  const { toast, fmt } = window.NTC;
  const txt = $('txt'), mic = $('mic'), stateTxt = $('stateTxt'), status = $('status'), live = $('live'), langSel = $('lang');

  let store = NTC.load();
  const persist = () => NTC.save(store);

  langSel.value = store.lang === 'en' ? 'en' : 'vi';
  const curItem = () => store.items.find(i => i.id === store.cur);
  if (curItem()) txt.value = curItem().text;

  function say(m, warn) { status.textContent = m; status.classList.toggle('warn', !!warn); }

  function renderHist() {
    const ul = $('hist'); ul.textContent = '';
    const items = store.items.filter(i => i.text.trim()).sort((a, b) => b.t - a.t);
    $('histEmpty').hidden = items.length > 0;
    for (const it of items) {
      const li = document.createElement('li');
      const o = document.createElement('button'); o.className = 'open'; o.type = 'button';
      o.setAttribute('aria-current', it.id === store.cur ? 'true' : 'false');
      const b = document.createElement('b'); b.textContent = fmt(it.t) + (it.kind === 'meeting' ? ' · cuộc họp' : '');
      const s = document.createElement('span'); s.textContent = it.text.trim().slice(0, 160);
      o.append(b, s);
      o.onclick = () => { stopAll(); store.cur = it.id; txt.value = it.text; persist(); renderHist(); count(); };
      const d = document.createElement('button'); d.className = 'del'; d.type = 'button'; d.textContent = '×';
      d.setAttribute('aria-label', 'Xoá bài lúc ' + fmt(it.t));
      d.onclick = () => { store.items = store.items.filter(x => x.id !== it.id); if (store.cur === it.id) { store.cur = null; txt.value = ''; count(); } persist(); renderHist(); toast('Đã xoá bài'); };
      li.append(o, d); ul.append(li);
    }
  }

  function count() { const n = (txt.value.trim().match(/\S+/g) || []).length; $('count').textContent = n + ' chữ'; }

  let saveT;
  function sync() {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      store = Object.assign(NTC.load(), { cur: store.cur, lang: store.lang, items: mergeItems(NTC.load().items, store.items) });
      let it = curItem() || (txt.value.trim() ? ensureItem() : null);
      if (it) { it.text = txt.value; it.t = Date.now(); }
      if (store.items.length > 200) store.items = store.items.sort((a, b) => b.t - a.t).slice(0, 200);
      persist(); renderHist();
    }, 300);
    count();
  }
  /* Giữ lại bài mà trang họp vừa lưu ở tab khác. */
  function mergeItems(a, b) { const m = new Map(); for (const i of a) m.set(i.id, i); for (const i of b) { const o = m.get(i.id); if (!o || i.t >= o.t) m.set(i.id, i); } return [...m.values()]; }
  window.addEventListener('storage', e => { if (e.key === NTC.KEY) { const s = NTC.load(); store.items = mergeItems(store.items, s.items); renderHist(); } });
  function ensureItem() {
    let it = curItem();
    if (!it) { it = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t0: Date.now(), t: Date.now(), text: '', segs: [] }; store.items.push(it); store.cur = it.id; }
    return it;
  }
  /* Người dùng gõ/sửa tay: đánh dấu để file Word không ghi giờ sai cho từng câu. */
  txt.addEventListener('input', () => { const it = curItem(); if (it) it.edited = true; sync(); });

  function append(t) {
    if (!t) return;
    let v = txt.value;
    if (!v.trim()) { v = ''; t = t.replace(/^\s+/, ''); }
    else if (!/\s$/.test(v) && !/^\s/.test(t)) t = ' ' + t;
    if (/(^|[.!?…]\s*)$/.test(v.replace(/\s+$/, '')) || !v.trim()) t = t.replace(/^(\s*)(\S)/, (m, a, c) => a + c.toLocaleUpperCase('vi'));
    txt.value = v + t;
    const it = ensureItem(); (it.segs = it.segs || []).push({ t: Date.now(), text: t.trim() });
    txt.scrollTop = txt.scrollHeight;
    sync();
  }
  function showLive(t) { live.textContent = t ? t : ''; }

  const LABEL = { idle: 'Bấm để nói', starting: 'Đang mở micro…', listening: 'Đang nghe… bấm để dừng', finishing: 'Đang ghi nốt…' };
  function setUI(s) { mic.dataset.s = s; mic.setAttribute('aria-pressed', s === 'idle' ? 'false' : 'true'); mic.setAttribute('aria-label', LABEL[s]); stateTxt.textContent = LABEL[s]; if (s === 'idle') showLive(''); }

  let engine = null;

  /* Cách nghe 1: trong app Android, dùng bộ nhận giọng nói của điện thoại. */
  const native = window.AndroidApp && window.AndroidApp.startSpeech ? window.AndroidApp : null;
  window.__nativeSpeech = (type, data) => {
    if (engine !== 'native') return;
    if (type === 'partial') showLive(data);
    else if (type === 'final') { showLive(''); append(String(data || '').trim()); }
    else if (type === 'state') {
      setUI(data);
      if (data === 'listening') say('Cứ nói tự nhiên, chữ sẽ hiện bên dưới.');
      if (data === 'idle') { engine = null; if (!status.classList.contains('warn')) say('Đã dừng. Bấm nút đỏ để nói tiếp.'); }
    } else if (type === 'error') {
      const m = {
        permission: 'Ứng dụng chưa được dùng micro. Vào Cài đặt › Ứng dụng › Nói thành chữ › Quyền › Micro để bật.',
        unavailable: 'Điện thoại này chưa có bộ nhận giọng nói. Cài hoặc cập nhật ứng dụng Google rồi thử lại.',
        network: 'Cần có mạng để nghe. Kiểm tra mạng rồi bấm lại.',
        language: 'Điện thoại chưa có tiếng nói cho ngôn ngữ này. Vào Cài đặt Google › Giọng nói để thêm Tiếng Việt.',
        busy: 'Micro đang bận. Đợi vài giây rồi bấm lại.'
      }[data] || 'Micro hoặc mạng vừa gặp lỗi. Bấm lại để thử.';
      say(m, true);
    }
  };

  /* Cách nghe 2: nhận giọng nói của trình duyệt (Chrome, Edge, Safari). */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, want = false, srBad = !SR;
  function srLang() { return langSel.value === 'en' ? 'en-US' : 'vi-VN'; }
  function startSR() {
    engine = 'sr';
    try {
      rec = new SR(); rec.lang = srLang(); rec.continuous = true; rec.interimResults = true;
      rec.onstart = () => { setUI('listening'); say('Cứ nói tự nhiên, chữ sẽ hiện bên dưới.'); };
      rec.onresult = e => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) append(r[0].transcript.trim()); else interim += r[0].transcript;
        }
        showLive(interim);
      };
      rec.onerror = e => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { want = false; srBad = true; say('Trình duyệt không cho trang này dùng micro. Bấm vào ô chữ rồi dùng nút micro trên bàn phím.', true); }
        else if (e.error === 'audio-capture') { want = false; say('Không tìm thấy micro. Kiểm tra micro rồi bấm lại.', true); }
        else if (e.error === 'network') { want = false; say('Cần có mạng để nghe. Kiểm tra mạng rồi bấm lại.', true); }
        else if (e.error === 'language-not-supported') { want = false; say('Trình duyệt này chưa nghe được ngôn ngữ đã chọn.', true); }
      };
      rec.onend = () => {
        showLive('');
        if (want) { try { rec.start(); return; } catch (e) {} }
        want = false; engine = null; setUI('idle');
        if (!status.classList.contains('warn')) say('Đã dừng. Bấm nút đỏ để nói tiếp.');
      };
      want = true; setUI('starting'); say('Đang mở micro…'); rec.start();
    } catch (e) { want = false; engine = null; setUI('idle'); say('Không mở được micro ở đây. Bấm vào ô chữ rồi dùng nút micro trên bàn phím.', true); }
  }

  function noEngine() {
    say('Trình duyệt này không cho nghe giọng nói trong trang. Trên điện thoại: bấm vào ô chữ rồi dùng nút micro trên bàn phím. Trên máy tính: mở trang bằng Chrome hoặc Edge.', true);
    txt.focus();
  }

  function toggle() {
    if (engine === 'native') { native.stopSpeech(); return; }
    if (engine === 'sr') { want = false; try { rec.stop(); } catch (e) {} return; }
    say('');
    if (native) { engine = 'native'; setUI('starting'); say('Đang mở micro…'); native.startSpeech(srLang()); return; }
    if (!srBad) { startSR(); return; }
    noEngine();
  }
  function stopAll() { if (engine) toggle(); }

  mic.addEventListener('click', toggle);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'm') { e.preventDefault(); toggle(); }
  });
  langSel.addEventListener('change', () => { store.lang = langSel.value; persist(); if (engine) { stopAll(); toast('Đã đổi ngôn ngữ. Bấm nút đỏ để nói tiếp.'); } });

  $('copy').addEventListener('click', () => { const v = txt.value; if (!v.trim()) { toast('Chưa có chữ để sao chép'); return; } NTC.copyText(v, txt); });
  if (NTC.isApp) $('dl').textContent = 'Lưu / chia sẻ';
  $('dl').addEventListener('click', () => {
    const v = txt.value; if (!v.trim()) { toast('Chưa có chữ để tải'); return; }
    if (!NTC.saveText(NTC.stamp('loi-noi'), v)) toast('Không tải được ở đây, hãy dùng Sao chép');
    else if (!NTC.isApp) toast('Đã tải về');
  });
  $('docx').addEventListener('click', () => {
    const v = txt.value; if (!v.trim()) { toast('Chưa có chữ để xuất'); return; }
    const it = curItem() || ensureItem();
    const segs = (it.segs || []).filter(x => x.text);
    const start = it.t0 || (segs[0] && segs[0].t) || it.t;
    let entries, note = '';
    if (!it.edited && segs.length) entries = segs;
    else { entries = v.split(/\n+/).map(s => s.trim()).filter(Boolean).map(text => ({ t: start, text })); note = 'Bài đã được sửa tay nên giờ ghi theo lúc bắt đầu bài.'; }
    const blob = NTCDocx.meetingLog({ title: 'Nhật ký ghi lời nói', start, end: it.t, entries, note });
    NTC.saveBlob(NTCDocx.fileName(start, 'loi-noi'), blob).then(ok => toast(ok ? (NTC.isApp ? 'Đã mở Chia sẻ' : 'Đã tải file Word') : 'Không xuất được ở đây'));
  });
  $('newb').addEventListener('click', () => { stopAll(); store.cur = null; txt.value = ''; persist(); renderHist(); count(); txt.focus(); toast('Bài mới. Bài cũ vẫn ở mục Bài đã nói.'); });
  $('clear').addEventListener('click', () => { if (!txt.value) return; txt.value = ''; sync(); toast('Đã xoá chữ trong bài này'); });

  /* Mở bài từ trang họp: index.html#bai=<id> */
  const m = location.hash.match(/bai=([\w]+)/);
  if (m && store.items.some(i => i.id === m[1])) { store.cur = m[1]; txt.value = curItem().text; persist(); }

  renderHist(); count();
})();
