/* Phần dùng chung cho mọi trang: lưu bài, thông báo nhỏ, tải file, cài như app. */
(function () {
  const KEY = 'noithanhchu.v1';
  const isApp = typeof window.AndroidApp !== 'undefined';
  if (isApp) document.documentElement.classList.add('is-app');

  function load() {
    let s = { items: [], cur: null, lang: 'vi' };
    try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && Array.isArray(v.items)) s = Object.assign(s, v); } catch (e) {}
    return s;
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }

  let toastT;
  function toast(m) {
    const t = document.getElementById('toast'); if (!t) return;
    t.textContent = m; t.classList.add('on'); clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), 2400);
  }

  const p2 = n => String(n).padStart(2, '0');
  function fmt(ts) { const d = new Date(ts); return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' · ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function stamp(prefix) { const d = new Date(); return prefix + '-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + '.txt'; }

  /* Tải chữ về máy. Trong app Android thì mở bảng Chia sẻ (lưu vào Drive, Zalo, Ghi chú…). */
  function saveText(filename, text) {
    if (isApp && window.AndroidApp.shareText) { window.AndroidApp.shareText(filename, text); return true; }
    try {
      const blob = new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return true;
    } catch (e) { return false; }
  }

  /* Lưu một file bất kỳ (ví dụ .docx). Trả về Promise<boolean>. */
  async function saveBlob(filename, blob) {
    if (isApp && window.AndroidApp.shareFile) {
      const ab = blob.arrayBuffer ? await blob.arrayBuffer() : await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsArrayBuffer(blob); });
      const buf = new Uint8Array(ab);
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      window.AndroidApp.shareFile(filename, blob.type || 'application/octet-stream', btoa(bin));
      return true;
    }
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return true;
    } catch (e) { return false; }
  }

  function copyText(v, textarea) {
    const fallback = () => {
      let ok = false;
      if (textarea) { textarea.focus(); textarea.select(); try { ok = document.execCommand('copy'); } catch (e) {} }
      toast(ok ? 'Đã sao chép' : 'Đã chọn sẵn chữ, bạn nhấn giữ hoặc Ctrl+C để sao chép');
    };
    try { navigator.clipboard.writeText(v).then(() => toast('Đã sao chép'), fallback); } catch (e) { fallback(); }
  }

  /* Cho phép cài như app và dùng khi mạng chập chờn (chỉ khi chạy trên https). */
  if (!isApp && 'serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  window.NTC = { KEY, isApp, load, save, toast, fmt, stamp, saveText, saveBlob, copyText };
})();
