/* Bảng bên của tiện ích: bắt âm thanh tab cuộc họp (và micro), ghi thành chữ có giờ. */
(function () {
  const $ = id => document.getElementById(id);
  const { MeetingTranscriber, PROVIDERS, DEFAULTS } = self.NTCMeeting;
  const store = chrome.storage.local;

  let toastT;
  const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400); };
  const say = (m, warn) => { $('status').textContent = m; $('status').classList.toggle('warn', !!warn); };
  const p2 = n => String(n).padStart(2, '0');

  let st = Object.assign({}, DEFAULTS), meet = null;
  const newMeet = () => ({ title: '', start: Date.now(), end: 0, entries: [] });

  /* ---------- Cài đặt ---------- */
  const prov = $('provider');
  for (const [k, p] of Object.entries(PROVIDERS)) prov.add(new Option(p.name, k));
  function fillModels() {
    const p = PROVIDERS[st.provider] || PROVIDERS.custom, m = $('model');
    m.textContent = ''; for (const x of p.models) m.add(new Option(x, x));
    if (!p.models.includes(st.model)) st.model = p.models[0];
    m.value = st.model; $('endpointRow').hidden = st.provider !== 'custom';
    $('keyHelp').textContent = p.keyUrl ? 'Lấy khoá tại ' + new URL(p.keyUrl).host + '.' : 'Máy chủ riêng có thể không cần khoá.';
  }
  function readForm() {
    st.provider = prov.value; st.model = $('model').value; st.key = $('key').value.trim(); st.endpoint = $('endpoint').value.trim();
    st.language = $('language').value; st.maxSec = Math.min(30, Math.max(6, +$('maxSec').value || 15)); st.includeMic = $('useMic').checked;
    store.set({ stt: st });
  }
  prov.addEventListener('change', () => { st.provider = prov.value; fillModels(); readForm(); });
  for (const id of ['model', 'key', 'endpoint', 'language', 'maxSec', 'useMic']) $(id).addEventListener('change', readForm);
  $('title').addEventListener('input', () => { meet.title = $('title').value; saveMeet(); });

  /* ---------- Hiển thị ---------- */
  const hms = NTCDocx.hms;
  const lineOf = e => '[' + hms(e.t) + '] ' + (e.src ? e.src + ': ' : '') + e.text;
  const plain = () => (meet.title ? meet.title + '\n' : '') + meet.entries.map(lineOf).join('\n');
  function addRow(e) {
    const li = document.createElement('li');
    const tm = document.createElement('time'); tm.textContent = hms(e.t);
    const tx = document.createElement('div');
    if (e.src) { const b = document.createElement('b'); b.textContent = e.src + ': '; tx.append(b); }
    tx.append(e.text); li.append(tm, tx); $('log').append(li);
    li.scrollIntoView({ block: 'end' });
  }
  function render() { $('log').textContent = ''; meet.entries.forEach(addRow); counts(); }
  function counts() { $('count').textContent = meet.entries.length + ' đoạn'; $('logEmpty').hidden = meet.entries.length > 0; }
  const saveMeet = () => store.set({ meeting: meet });

  /* ---------- Quyền micro ---------- */
  async function micGranted() { try { return (await navigator.permissions.query({ name: 'microphone' })).state === 'granted'; } catch (e) { return false; } }
  async function refreshMicNote() { $('micNote').hidden = !$('useMic').checked || await micGranted(); }
  $('useMic').addEventListener('change', refreshMicNote);
  $('grant').addEventListener('click', () => chrome.tabs.create({ url: chrome.runtime.getURL('permission.html') }));
  window.addEventListener('focus', refreshMicNote);

  /* ---------- Ghi ---------- */
  let tr = null, streams = [];
  const stopStreams = () => { for (const s of streams) for (const t of s.getTracks()) t.stop(); streams = []; };
  function setRunning(on) {
    $('start').disabled = on; $('stop').disabled = !on; $('useMic').disabled = on;
    $('pill').textContent = on ? 'Đang ghi' : 'Chưa ghi'; $('pill').classList.toggle('on', on); $('meters').hidden = !on;
  }

  async function captureTab() {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab) throw new Error('Không tìm thấy tab đang mở.');
    const id = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
    const s = await navigator.mediaDevices.getUserMedia({ audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: id } }, video: false });
    return { stream: s, monitor: true }; // bắt tab sẽ tắt tiếng tab, nên phát lại ra loa
  }
  async function pickTab() {
    const s = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'browser' }, audio: { suppressLocalAudioPlayback: false }, systemAudio: 'include' });
    if (!s.getAudioTracks().length) { s.getTracks().forEach(t => t.stop()); throw new Error('Chưa bật “Chia sẻ âm thanh của thẻ”.'); }
    return { stream: s, monitor: false };
  }

  async function start() {
    readForm();
    if (st.provider !== 'custom' && !st.key) { $('settingsCard').open = true; say('Chưa có khoá API. Dán khoá vào phần Cài đặt bên dưới.', true); $('key').focus(); return; }
    if (st.provider === 'custom') {
      if (!st.endpoint) { $('settingsCard').open = true; say('Chưa có địa chỉ máy chủ.', true); return; }
      try { const origin = new URL(st.endpoint).origin + '/*'; if (!await chrome.permissions.request({ origins: [origin] })) { say('Cần cho phép tiện ích gọi tới máy chủ riêng.', true); return; } } catch (e) { say('Địa chỉ máy chủ không hợp lệ.', true); return; }
    }
    const sources = [];
    let cap;
    try { cap = await captureTab(); }
    catch (e) {
      say('Không bắt thẳng được tab này (' + (e.message || e) + '). Hãy chọn tab cuộc họp trong hộp thoại vừa mở.', true);
      try { cap = await pickTab(); } catch (e2) { say('Chưa lấy được âm thanh cuộc họp. Bấm biểu tượng tiện ích ngay trên tab cuộc họp rồi bấm Bắt đầu lại. ' + (e2.message || ''), true); return; }
    }
    streams.push(cap.stream);
    cap.stream.getAudioTracks().forEach(t => t.addEventListener('ended', () => stop()));
    sources.push({ stream: cap.stream, label: 'Cuộc họp', monitor: cap.monitor });

    if ($('useMic').checked) {
      if (await micGranted()) {
        try { const ms = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); streams.push(ms); sources.push({ stream: ms, label: 'Bạn', monitor: false }); }
        catch (e) { toast('Không mở được micro, chỉ ghi âm thanh cuộc họp'); }
      } else { toast('Micro chưa được cấp quyền, chỉ ghi âm thanh cuộc họp'); refreshMicNote(); }
    }
    $('lvMicRow').hidden = !sources.some(s => s.label === 'Bạn');
    if (!meet.entries.length) meet.start = Date.now();
    tr = new MeetingTranscriber({
      settings: st, workletUrl: 'lib/pcm-worklet.js', onStatus: say,
      onLevel: (label, lv) => { (label === 'Bạn' ? $('lvMic') : $('lvMeeting')).style.width = Math.round(lv * 100) + '%'; },
      onEntry: e => { meet.entries.push(e); meet.end = Date.now(); addRow(e); counts(); saveMeet(); },
      onFatal: () => stop()
    });
    try { await tr.start(sources); setRunning(true); }
    catch (e) { stopStreams(); tr = null; say(e.message, true); }
  }

  async function stop() {
    if (!tr) return;
    const t = tr; tr = null;
    stopStreams(); setRunning(false);
    await t.stop();
    meet.end = Date.now(); saveMeet();
    if (meet.entries.length) say('Đã dừng. Bấm “Xuất Word” để lưu nhật ký cuộc họp.');
  }

  function download(name, blob) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  $('start').addEventListener('click', start);
  $('stop').addEventListener('click', stop);
  $('docx').addEventListener('click', () => {
    if (!meet.entries.length) { toast('Chưa có nội dung để xuất'); return; }
    download(NTCDocx.fileName(meet.start), NTCDocx.meetingLog({ title: meet.title || 'Nhật ký cuộc họp', start: meet.start, end: meet.end || Date.now(), entries: meet.entries, note: 'Ghi tự động bằng Nói thành chữ. Có thể có từ nghe sai, nên đọc lại trước khi gửi.' }));
    toast('Đã tải file Word');
  });
  $('copy').addEventListener('click', () => { if (!meet.entries.length) return toast('Chưa có nội dung'); navigator.clipboard.writeText(plain()).then(() => toast('Đã sao chép'), () => toast('Không sao chép được')); });
  $('dl').addEventListener('click', () => {
    if (!meet.entries.length) return toast('Chưa có nội dung');
    const d = new Date(meet.start);
    download('nhat-ky-hop-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '.txt', new Blob(['\ufeff' + plain()], { type: 'text/plain;charset=utf-8' }));
  });
  $('clear').addEventListener('click', () => {
    if (tr) return toast('Dừng ghi trước đã');
    if (meet.entries.length && !confirm('Bắt đầu cuộc họp mới? Nội dung hiện tại sẽ bị xoá khỏi bảng này (hãy xuất Word trước nếu cần).')) return;
    meet = newMeet(); $('title').value = ''; saveMeet(); render(); say('Sẵn sàng cho cuộc họp mới.');
  });

  /* ---------- Khởi động ---------- */
  store.get(['stt', 'meeting'], v => {
    Object.assign(st, v.stt || {});
    meet = v.meeting && Array.isArray(v.meeting.entries) ? v.meeting : newMeet();
    prov.value = st.provider; fillModels();
    $('key').value = st.key || ''; $('endpoint').value = st.endpoint || ''; $('language').value = st.language;
    $('maxSec').value = st.maxSec; $('useMic').checked = st.includeMic !== false; $('title').value = meet.title || '';
    if (!st.key && st.provider !== 'custom') { $('settingsCard').open = true; say('Dán khoá API vào phần Cài đặt bên dưới trước khi bắt đầu.'); }
    else say('Sẵn sàng. Mở tab cuộc họp rồi bấm Bắt đầu.');
    render(); refreshMicNote();
  });
})();
