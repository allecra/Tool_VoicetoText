# Ghi chữ cuộc họp online

## Vì sao trang chính không ghi được cuộc họp

Nhận giọng nói có sẵn của trình duyệt **chỉ nghe micro**. Nó không nghe được tiếng của người khác phát ra từ tab Meet hay từ app Zoom, Teams. Muốn ghi cả cuộc họp, phải lấy âm thanh của tab hoặc của máy, rồi gửi tới một dịch vụ chuyển giọng nói thành chữ. Dịch vụ đó cần **khoá API của bạn**.

## Chọn cách nào

| Bạn họp bằng | Cách dùng | Ghi chú |
|---|---|---|
| Google Meet, Zoom web, Teams web trên Chrome/Edge | **Tiện ích** (`extension/`): bấm biểu tượng, bấm Bắt đầu. Hoặc **trang họp** `hop.html` › “Một tab trình duyệt”. | Ổn định nhất. Ghi được cả người khác và giọng bạn. |
| Zoom, Teams bản cài trên **Windows** | Trang họp `hop.html` › “Cả màn hình kèm âm thanh máy”, bật **Chia sẻ âm thanh hệ thống**. | Ghi mọi âm thanh máy đang phát (tắt nhạc, video khác khi họp). |
| Zoom, Teams bản cài trên **Mac** | Mở cuộc họp bằng trình duyệt (Zoom: “Tham gia từ trình duyệt”; Teams: teams.microsoft.com) rồi dùng tiện ích. Hoặc dùng phụ đề có sẵn của app. | Chrome trên Mac thường không cho lấy âm thanh của app khác. |
| Họp trực tiếp trong phòng | Trang họp › “Chỉ micro”. | Đặt máy gần người nói. |
| Điện thoại | Dùng phụ đề có sẵn của Zoom, Meet, Teams. | Android, iPhone không cho app khác lấy âm thanh cuộc gọi. |

Phụ đề có sẵn, miễn phí, không cần khoá: Google Meet, Zoom và Teams đều có phụ đề tự động; tiếng Việt và chức năng lưu bản ghi tuỳ gói tài khoản và quyền chủ phòng, nên kiểm tra trong cài đặt cuộc họp của bạn. Khi có phụ đề, bạn có thể sao chép bản ghi của app thay cho công cụ này.

## Lấy khoá API

- **Groq** (mặc định, có gói miễn phí): tạo tài khoản ở console.groq.com, vào API Keys, tạo khoá, dán vào ô “Khoá API”. Gói miễn phí giới hạn số lượt và số phút âm thanh mỗi giờ, mỗi ngày; khi chạm giới hạn, trang sẽ tự chờ rồi gửi tiếp.
- **OpenAI** (trả phí theo phút): platform.openai.com › API keys.
- **Máy chủ riêng**: bất kỳ máy chủ nào có địa chỉ chuẩn OpenAI `/v1/audio/transcriptions` (ví dụ tự chạy Whisper). Chọn “Máy chủ riêng” và dán địa chỉ.

Khoá chỉ lưu trên máy bạn (trình duyệt hoặc tiện ích) và chỉ gửi tới dịch vụ bạn chọn. Đừng đưa khoá vào code hay chia sẻ cho người khác.

## Cài tiện ích Chrome/Edge (chưa đưa lên cửa hàng)

1. Tải `noi-thanh-chu-extension.zip` ở mục Artifacts trên GitHub, giải nén. (Hoặc dùng thẳng thư mục `extension/`.)
2. Chrome: mở `chrome://extensions` (Edge: `edge://extensions`), bật **Chế độ dành cho nhà phát triển**.
3. Bấm **Tải tiện ích đã giải nén** (Load unpacked), chọn thư mục vừa giải nén.
4. Ghim biểu tượng micro đỏ lên thanh công cụ.

Dùng:

1. Mở tab cuộc họp, bấm biểu tượng tiện ích (hoặc **Alt+Shift+M**). Bảng ghi chữ mở bên phải.
2. Lần đầu: mở “Cài đặt chuyển giọng nói”, dán khoá. Muốn ghi cả giọng bạn: bấm **Cấp quyền micro** một lần.
3. Bấm **Bắt đầu ghi tab này**. Chữ hiện sau mỗi câu, chậm vài giây, kèm giờ và nhãn “Bạn” hoặc “Cuộc họp”.
4. Xong: **Dừng** › **Xuất Word** để lưu nhật ký cuộc họp (.docx).

Đưa lên Chrome Web Store (tuỳ chọn) cần tài khoản nhà phát triển (phí đăng ký một lần) và trang chính sách quyền riêng tư; tải file zip lên trang quản lý của Google.

## File Word nhật ký cuộc họp

Gồm: tên cuộc họp, ngày, giờ bắt đầu, giờ kết thúc, thời lượng, số đoạn; rồi từng đoạn dạng `[09:15:32] (Cuộc họp) nội dung…`. File tạo ngay trong trình duyệt, không gửi đi đâu. Trang chính “Nói thành chữ” cũng có nút **Xuất Word**, ghi giờ từng câu bạn nói (nếu bạn sửa tay chữ thì file chỉ ghi giờ bắt đầu bài).

## Giới hạn cần biết

- Chữ hiện chậm vài giây (đợi bạn ngừng nói mới gửi đoạn), không hiện từng chữ như trang chính.
- Công cụ chia người nói theo **nguồn** (“Bạn” qua micro, “Cuộc họp” là mọi người khác), không phân biệt từng người trong cuộc họp.
- Không đeo tai nghe thì micro có thể thu lại tiếng loa, làm câu bị ghi hai lần.
- Đôi khi mô hình “bịa” câu kiểu “Hãy đăng ký kênh…” lúc im lặng; công cụ đã lọc các câu thường gặp nhưng nên đọc lại trước khi gửi biên bản.
- Gọi thẳng dịch vụ từ trang web phụ thuộc vào việc dịch vụ cho phép gọi từ trình duyệt. Nếu trang họp báo “trình duyệt chặn gọi thẳng”, dùng tiện ích (tiện ích không bị chặn).
- Nên báo cho mọi người biết cuộc họp đang được ghi chữ.

## Hướng phát triển thêm (chưa làm)

- **App máy tính (Electron)**: lấy âm thanh hệ thống trên cả Windows và Mac đời mới, chạy nền khi họp Zoom/Teams bản cài. Làm được, nhưng phải đóng gói, ký app cho từng hệ điều hành.
- **Chữ hiện liên tục** bằng dịch vụ truyền trực tiếp (Deepgram, Soniox…): nhanh hơn, cần khoá của dịch vụ đó.
