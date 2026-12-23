# Nói thành chữ

Công cụ chuyển giọng nói tiếng Việt thành chữ, gồm 3 phần dùng chung một bộ giao diện:

| Phần | Dùng để | Cần gì |
|---|---|---|
| **Trang web** (`web/`) | Bấm nút đỏ, nói, chữ hiện ngay. Sửa, sao chép, tải `.txt`, **xuất Word (.docx)**. Cài được như app (PWA). | Chrome, Edge hoặc Safari, có mạng. Miễn phí. |
| **Trang họp** (`web/hop.html`) | Ghi chữ cuộc họp Google Meet, Zoom, Teams (bản web, và bản cài trên Windows), mỗi đoạn kèm giờ và người nói (“Bạn” / “Cuộc họp”), **xuất Word nhật ký cuộc họp**. | Chrome hoặc Edge trên máy tính, và **khoá API** của một dịch vụ chuyển giọng nói (Groq có gói miễn phí). |
| **App Android** (`android/`) | Bản cài `.apk`, dùng bộ nhận giọng nói của điện thoại. | Android 7 trở lên, có ứng dụng Google. |
| **Tiện ích Chrome/Edge** (`extension/`) | Bấm một lần để ghi chữ tab cuộc họp ngay trong bảng bên cạnh, xuất Word. | Chrome hoặc Edge 116 trở lên, khoá API như trang họp. |

## Cấu trúc thư mục

```
index.html, .nojekyll  Để GitHub Pages đăng thẳng từ nhánh main: trang gốc chuyển vào web/
web/                 Trang web tĩnh (đây là thư mục đem đi đăng)
  index.html         Trang chính: đọc chính tả
  hop.html           Trang ghi chữ cuộc họp
  js/                Code: app.js, hop.js, meeting-core.js (lõi ghi họp), docx.js (tạo file Word)
  manifest.webmanifest, sw.js, icons/   Để cài như app và mở được khi mạng yếu
android/             Dự án Android Studio (Java), lấy thẳng giao diện từ web/
extension/           Tiện ích Chrome/Edge (Manifest V3)
scripts/             sync-extension.sh: chép file dùng chung từ web/ sang extension/
docs/                Hướng dẫn chi tiết
.github/workflows/   Tự đăng web lên GitHub Pages và tự tạo file .apk
netlify.toml, vercel.json   Cấu hình sẵn nếu dùng Netlify hoặc Vercel
```

## Bắt đầu nhanh

1. **Đưa lên GitHub**: tạo một kho mới trên GitHub (để trống, không thêm README), rồi trong thư mục này chạy:
   ```bash
   git init
   git add .
   git commit -m "Nói thành chữ: bản đầu tiên"
   git branch -M main
   git remote add origin https://github.com/<tên-bạn>/<tên-kho>.git
   git push -u origin main
   ```
2. **Đăng trang web và gắn tên miền**: xem [docs/TRIEN-KHAI.md](docs/TRIEN-KHAI.md). Cách gọn nhất là GitHub Pages: vào Settings › Pages, chọn **Deploy from a branch**, nhánh `main`, thư mục `/ (root)`. Trang gốc tự chuyển vào app ở `/web/`. Sau đó điền tên miền ở cùng chỗ.
3. **Lấy file .apk**: sau khi push, vào tab **Actions** › “Tạo APK và tiện ích” › lần chạy mới nhất › tải mục **Artifacts**. Chi tiết trong [docs/ANDROID.md](docs/ANDROID.md).
4. **Ghi chữ cuộc họp**: xem [docs/HOP-ONLINE.md](docs/HOP-ONLINE.md).

Chạy thử trên máy mình: `cd web && python3 -m http.server 8080` rồi mở http://localhost:8080 bằng Chrome (micro chạy được trên localhost hoặc https).

## Âm thanh đi đâu

- **Trang chính** dùng nhận giọng nói có sẵn của trình duyệt. Với Chrome, âm thanh được gửi tới máy chủ của Google để chuyển thành chữ; Safari dùng dịch vụ của Apple.
- **App Android** dùng bộ nhận giọng nói của điện thoại (thường là ứng dụng Google).
- **Trang họp và tiện ích** gửi từng đoạn âm thanh tới dịch vụ bạn chọn (Groq, OpenAI hoặc máy chủ riêng), bằng khoá của bạn. Khoá chỉ lưu trên máy bạn. Trang web không có máy chủ riêng và không thu thập gì.
- Chữ đã ghi và lịch sử chỉ nằm trong trình duyệt hoặc app trên máy đó.

Ghi âm cuộc họp: nên báo cho mọi người trong cuộc họp biết bạn đang ghi chữ.

## Sửa code

- Sửa giao diện trong `web/`. App Android tự lấy bản mới ở lần build sau.
- Sửa `web/js/meeting-core.js`, `docx.js`, `pcm-worklet.js` hoặc `css/app.css` thì chạy `sh scripts/sync-extension.sh` để chép sang tiện ích.
- Mỗi lần đổi code web, tăng `VERSION` trong `web/sw.js` để máy người dùng lấy bản mới.

## Giấy phép

MIT (xem `LICENSE`, nhớ điền tên bạn).
