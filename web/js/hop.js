/* Trang Ghi chữ cuộc họp */
(function () {
  const $ = id => document.getElementById(id);
  const { toast } = window.NTC;
  const { MeetingTranscriber, PROVIDERS, DEFAULTS } = window.NTCMeeting;
  const SKEY = 'noithanhchu.stt', MKEY = 'noithanhchu.meeting.cur';

  /* ---------- Cài đặt ---------- */
  let st = Object.assign({}, DEFAULTS, { remember: true });
  try { Object.assign(st, JSON.parse(localStorage.getItem(SKEY)) || {}); } catch (e) {}
  const prov = $('provider');
  for (const [k, p] of Object.entries(PROVIDERS)) prov.add(new Option(p.name, k));
  function fillModels() {
    const p = PROVIDERS[st.provider] || PROVIDERS.custom, m = $('model');
    m.textContent = ''; for (const x of p.models) m.add(new Option(x, x));
    if (!p.models.includes(st.model)) st.model = p.models[0];
    m.value = st.model;
    $('endpointRow').hidden = st.provider !== 'custom';
    const help = $('keyHelp'); help.textContent = '';
    if (p.keyUrl) { help.append('Lấy khoá tại '); const a = document.createElement('a'); a.href = p.keyUrl; a.target = '_blank'; a.rel = 'noopener'; a.textContent = new URL(p.keyUrl).host; help.append(a, '.'); }
    else help.textContent = 'Máy chủ riêng có thể không cần khoá.';
  }
  function showSettings() {
    prov.value = st.provider; fillModels();
    $('key').value = st.key || ''; $('endpoint').value = st.endpoint || ''; $('language').value = st.language;
    $('maxSec').value = st.maxSec; $('remember').checked = st.remember !== false; $('useMic').checked = st.includeMic !== false;
    $('source').value = st.source || 'tab'; sourceHint();
  }
  function saveSettings() {
    st.provider = prov.value; st.model = $('model').value; st.key = $('key').value.trim(); st.endpoint = $('endpoint').value.trim();
    st.language = $('language').value; st.maxSec = Math.min(30, Math.max(6, +$('maxSec').value || 15));
    st.remember = $('remember').checked; st.includeMic = $('useMic').checked; st.source = $('source').value;
    const copy = Object.assign({}, st); if (!st.remember) copy.key = '';
    try { localStorage.setItem(SKEY, JSON.stringify(copy)); } catch (e) {}
  }
  prov.addEventListener('change', () => { st.provider = prov.value; fillModels(); saveSettings(); });
  for (const id of ['model', 'key', 'endpoint', 'language', 'maxSec', 'remember', 'useMic']) $(id).addEventListener('change', saveSettings);

  const HINTS = {
    tab: 'Khi bấm Bắt đầu, chọn thẻ “Thẻ Chrome”, chọn tab cuộc họp và bật “Chia sẻ âm thanh của thẻ”.',
    screen: 'Khi bấm Bắt đầu, chọn “Toàn bộ màn hình” và bật “Chia sẻ âm thanh hệ thống”. Cách này chạy trên Chrome hoặc Edge cho Windows.',
    mic: 'Chỉ nghe micro của máy này. Hợp với họp trực tiếp trong phòng.'
  };
  function sourceHint() { const v = $('source').value; $('sourceHint').textContent = HINTS[v]; $('micRow').hidden = v === 'mic'; }
  $('source').addEventListener('change', () => { sourceHint(); saveSettings(); });

  /* ---------- Phiên họp ---------- */
  let meet = null;
  try { meet = JSON.parse(localStorage.getItem(MKEY)); } catch (e) {}
  if (!meet || !Array.isArray(meet.entries)) meet = null;
  const newMeet = () => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: '', start: Date.now(), end: 0, entries: [] });
  if (!meet) meet = newMeet();
  $('title').value = meet.title || '';
  $('title').addEventListener('input', () => { meet.title = $('title').value; persistMeet(); });

  const lineOf = e => '[' + NTCDocx.hms(e.t) + '] ' + (e.src ? e.src + ': ' : '') + e.text;
  function plain() { return (meet.title ? meet.title + '\n' : '') + meet.entries.map(lineOf).join('\n'); }
  function persistMeet() {
    try { localStorage.setItem(MKEY, JSON.stringify(meet)); } catch (e) {}
    if (!meet.entries.length) return;
    /* Lưu vào mục “Bài đã nói” của trang chính */
    const s = NTC.load(); let it = s.items.find(i => i.id === meet.id);
    if (!it) { it = { id: meet.id, kind: 'meeting' }; s.items.push(it); }
    Object.assign(it, { t0: meet.start, t: meet.end || Date.now(), text: plain(), segs: meet.entries, title: meet.title, edited: false });
    NTC.save(s);
  }
  function addRow(e) {
    const li = document.createElement('li');
    const tm = document.createElement('time'); tm.textContent = NTCDocx.hms(e.t);
    const tx = document.createElement('div');
    if (e.src) { const b = document.createElement('b'); b.textContent = e.src + ': '; tx.append(b); }
    tx.append(e.text); li.append(tm, tx); $('log').append(li);
    $('log').scrollTop = $('log').scrollHeight;
  }
  function render() { $('log').textContent = ''; meet.entries.forEach(addRow); counts(); }
  function counts() { $('count').textContent = meet.entries.length + ' đoạn'; $('logEmpty').hidden = meet.entries.length > 0; }
  render();

  /* ---------- Ghi ---------- */
  let tr = null, streams = [];
  const say = (m, warn) => { $('status').textContent = m; $('status').classList.toggle('warn', !!warn); };
  function setRunning(on) {
    $('start').disabled = on; $('stop').disabled = !on; $('source').disabled = on; $('useMic').disabled = on;
    $('pill').textContent = on ? 'Đang ghi' : 'Chưa ghi'; $('pill').classList.toggle('on', on); $('meters').hidden = !on;
  }
  function stopStreams() { for (const s of streams) for (const t of s.getTracks()) t.stop(); streams = []; }

  async function start() {
    saveSettings();
    if (st.provider !== 'custom' && !st.key) { say('Chưa có khoá API. Dán khoá vào phần Cài đặt bên phải.', true); $('key').focus(); return; }
    if (st.provider === 'custom' && !st.endpoint) { say('Chưa có địa chỉ máy chủ.', true); $('endpoint').focus(); return; }
    const mode = $('source').value, sources = [];
    try {
      if (mode !== 'mic') {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { say('Trình duyệt này không cho lấy âm thanh tab hoặc màn hình. Hãy dùng Chrome hoặc Edge trên máy tính.', true); return; }
        const ds = await navigator.mediaDevices.getDisplayMedia({
          video: { displaySurface: mode === 'tab' ? 'browser' : 'monitor' },
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false },
          systemAudio: 'include', selfBrowserSurface: 'exclude', surfaceSwitching: 'include', monitorTypeSurfaces: 'include'
        });
        streams.push(ds);
        if (!ds.getAudioTracks().length) {
          stopStreams();
          say(mode === 'tab' ? 'Chưa lấy được âm thanh: khi chọn tab, nhớ bật ô “Chia sẻ âm thanh của thẻ”. Bấm Bắt đầu để thử lại.' : 'Chưa lấy được âm thanh máy: nhớ bật ô “Chia sẻ âm thanh hệ thống”. Trên Mac, hãy mở cuộc họp trong trình duyệt và chọn một tab.', true);
          return;
        }
        ds.getVideoTracks().forEach(t => t.addEventListener('ended', () => stop()));
        ds.getAudioTracks().forEach(t => t.addEventListener('ended', () => stop()));
        sources.push({ stream: new MediaStream(ds.getAudioTracks()), label: 'Cuộc họp', monitor: false });
      }
      if (mode === 'mic' || $('useMic').checked) {
        try {
          const ms = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
          streams.push(ms); sources.push({ stream: ms, label: mode === 'mic' ? 'Phòng họp' : 'Bạn', monitor: false });
        } catch (e) {
          if (mode === 'mic') { stopStreams(); say('Trình duyệt chưa cho dùng micro. Bấm biểu tượng ổ khoá cạnh địa chỉ trang để cho phép.', true); return; }
          toast('Không mở được micro, chỉ ghi âm thanh cuộc họp');
        }
      }
    } catch (e) {
      stopStreams();
      say(e && e.name === 'NotAllowedError' ? 'Bạn đã huỷ chọn nguồn âm thanh. Bấm Bắt đầu để thử lại.' : 'Không lấy được âm thanh: ' + (e && e.message || e), true);
      return;
    }
    $('lvMicRow').hidden = !sources.some(s => s.label === 'Bạn');
    if (!meet.entries.length) { meet.start = Date.now(); }
    tr = new MeetingTranscriber({
      settings: st, workletUrl: 'js/pcm-worklet.js',
      onStatus: say,
      onLevel: (label, lv) => { const el = label === 'Bạn' ? $('lvMic') : $('lvMeeting'); el.style.width = Math.round(lv * 100) + '%'; },
      onEntry: e => { meet.entries.push(e); meet.end = Date.now(); addRow(e); counts(); persistMeet(); },
      onFatal: () => { stop(); }
    });
    try { await tr.start(sources); setRunning(true); }
    catch (e) { stopStreams(); tr = null; say(e.message, true); }
  }

  async function stop() {
    if (!tr) return;
    const t = tr; tr = null;
    stopStreams(); setRunning(false);
    await t.stop();
    meet.end = Date.now(); persistMeet();
    if (meet.entries.length) say('Đã dừng. Bấm “Xuất Word” để lưu nhật ký cuộc họp.');
  }
  window.addEventListener('beforeunload', e => { if (tr) { e.preventDefault(); e.returnValue = ''; } });

  $('start').addEventListener('click', start);
  $('stop').addEventListener('click', stop);
  $('docx').addEventListener('click', () => {
    if (!meet.entries.length) { toast('Chưa có nội dung để xuất'); return; }
    const blob = NTCDocx.meetingLog({ title: meet.title || 'Nhật ký cuộc họp', start: meet.start, end: meet.end || Date.now(), entries: meet.entries, note: 'Ghi tự động bằng Nói thành chữ. Có thể có từ nghe sai, nên đọc lại trước khi gửi.' });
    NTC.saveBlob(NTCDocx.fileName(meet.start), blob).then(ok => toast(ok ? 'Đã tải file Word' : 'Không xuất được ở đây'));
  });
  $('copy').addEventListener('click', () => { if (!meet.entries.length) { toast('Chưa có nội dung'); return; } NTC.copyText(plain()); });
  $('dl').addEventListener('click', () => { if (!meet.entries.length) { toast('Chưa có nội dung'); return; } NTC.saveText(NTC.stamp('nhat-ky-hop'), plain()); });
  $('clear').addEventListener('click', () => {
    if (tr) { toast('Dừng ghi trước đã'); return; }
    if (meet.entries.length && !confirm('Bắt đầu cuộc họp mới? Cuộc họp cũ vẫn được giữ ở mục “Bài đã nói” của trang chính.')) return;
    meet = newMeet(); $('title').value = ''; persistMeet(); render(); say('Sẵn sàng cho cuộc họp mới.');
  });

  showSettings();
  if (st.key || st.provider === 'custom') say('Sẵn sàng. Chọn nguồn âm thanh rồi bấm Bắt đầu ghi.');
})();
