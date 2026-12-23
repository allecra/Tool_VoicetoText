# App Android (.apk)

## Vì sao làm app riêng, không bọc trang web lại

Trình hiển thị web bên trong app Android (WebView) **không có** chức năng nhận giọng nói của Chrome. Nếu chỉ bọc trang web, nút đỏ sẽ không nghe được gì. Vì vậy app này:

- hiện đúng giao diện trong thư mục `web/` (đóng gói sẵn trong app, mở được không cần tên miền),
- nhưng khi bấm nút đỏ thì gọi **bộ nhận giọng nói của điện thoại** (dịch vụ của ứng dụng Google), hỗ trợ tiếng Việt,
- nút “Lưu / chia sẻ” và “Xuất Word” lưu một bản vào **Tải xuống/NoiThanhChu** (Android 10 trở lên) và mở bảng Chia sẻ (Zalo, Drive, Gmail…).

Giới hạn cần biết:

- Cần có ứng dụng Google trên máy (máy bán ở Việt Nam hầu hết có sẵn). Máy không có dịch vụ Google (một số máy Huawei) sẽ báo không có bộ nhận giọng nói.
- Bộ nhận giọng nói của Android tự dừng sau mỗi câu; app tự bật lại cho tới khi bạn bấm dừng, nên một số máy có thể kêu “tít” giữa các câu.
- Trang ghi chữ cuộc họp không có trong app (Android không cho app khác lấy âm thanh của Zoom, Meet). Trên điện thoại, dùng phụ đề có sẵn của Zoom, Meet, Teams.
- Không cần mạng để mở app, nhưng thường cần mạng khi nói (trừ khi máy đã tải gói tiếng Việt ngoại tuyến trong Cài đặt Google › Giọng nói).

## Lấy file .apk (không cần cài gì trên máy bạn)

1. Push code lên GitHub (nhánh `main`).
2. Tab **Actions** › “Tạo APK và tiện ích” tự chạy (khoảng 3–6 phút).
3. Mở lần chạy đó, kéo xuống **Artifacts**, tải `noi-thanh-chu` (file zip), giải nén ra `noi-thanh-chu-debug.apk`.
4. Gửi file vào điện thoại, mở để cài. Android sẽ hỏi cho phép cài từ nguồn này: chọn Cho phép.

Bản **debug** cài và dùng bình thường được. Mỗi lần GitHub build, khoá ký debug có thể khác nhau, nên khi cài bản mới đè bản cũ có thể phải gỡ bản cũ trước (mất lịch sử trong app). Muốn cập nhật đè được, hãy tạo khoá ký riêng như dưới.

Muốn file nằm sẵn ở mục **Releases** của kho: tạo tag, ví dụ `git tag v1.0.0 && git push origin v1.0.0`.

## Bản phát hành có ký (tuỳ chọn, để cập nhật đè và đưa lên cửa hàng)

1. Tạo khoá (một lần, trên máy có Java):
   ```bash
   keytool -genkeypair -v -keystore release.jks -alias noithanhchu -keyalg RSA -keysize 2048 -validity 10000
   ```
   Giữ file `release.jks` và mật khẩu thật cẩn thận. Mất là không cập nhật app được nữa. **Không** đưa file này vào kho code (đã có trong `.gitignore`).
2. Đổi khoá ra chữ: `base64 -w0 release.jks > release.txt` (trên Mac: `base64 -i release.jks -o release.txt`).
3. Trên GitHub: **Settings › Secrets and variables › Actions › New repository secret**, thêm 4 mục:
   - `ANDROID_KEYSTORE_BASE64`: nội dung file `release.txt`
   - `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (ví dụ `noithanhchu`), `ANDROID_KEY_PASSWORD`
4. Push lại. Artifacts sẽ có thêm `noi-thanh-chu.apk` đã ký.

Trước khi phát hành rộng, đổi `applicationId` trong `android/app/build.gradle` thành tên riêng (ví dụ `vn.tenmiencuaban.noithanhchu`). Đưa lên Google Play cần tài khoản nhà phát triển và file `.aab` (`./gradlew bundleRelease`).

## Build trên máy của bạn (tuỳ chọn)

Cài Android Studio, mở thư mục `android/`, bấm Run. Hoặc dòng lệnh (cần Android SDK):

```bash
cd android
./gradlew assembleDebug
# file ra ở android/app/build/outputs/apk/debug/app-debug.apk
```
