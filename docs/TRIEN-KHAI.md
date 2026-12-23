# Đăng trang web và gắn tên miền

Trang web là các file tĩnh trong thư mục `web/`, không cần máy chủ, không cần lệnh build. Chọn **một** trong các cách dưới. Cách nào cũng có https miễn phí (micro chỉ chạy trên https).

## Cách 1: GitHub Pages, đăng thẳng từ nhánh (đơn giản nhất, kho đang dùng cách này)

1. **Settings › Pages › Build and deployment › Source**: chọn **Deploy from a branch**.
2. **Branch**: chọn `main` và thư mục `/ (root)`, bấm Save.
3. Đợi 1–2 phút. Trang ở `https://<tên-bạn>.github.io/<tên-kho>/`, tự chuyển vào app ở `.../web/`. Trang họp ở `.../web/hop.html`.
4. Gắn tên miền và DNS như bước 4–6 của Cách 1b bên dưới. Khi đó app ở `https://tên-miền/web/`. GitHub sẽ tự thêm file `CNAME` vào kho.

File `index.html` và `.nojekyll` ở thư mục gốc là để cách này chạy được: `index.html` chuyển người dùng vào `web/`, còn `.nojekyll` bảo GitHub đăng nguyên các file, không biến README thành trang chủ.

## Cách 1b: GitHub Pages bằng GitHub Actions (app nằm ngay ở địa chỉ gốc, không có /web/)

1. Push code lên nhánh `main` (xem README).
2. Trên GitHub: **Settings › Pages › Build and deployment › Source** chọn **GitHub Actions**.
3. Mở `.github/workflows/pages.yml`, bỏ dấu `#` ở 3 dòng `push` để luồng tự chạy mỗi lần đẩy code. Vào tab **Actions**, chạy “Đăng trang web lên GitHub Pages (cách Actions)”. Xong sẽ có địa chỉ dạng `https://<tên-bạn>.github.io/<tên-kho>/`.
4. Gắn tên miền: **Settings › Pages › Custom domain**, gõ tên miền (ví dụ `noithanhchu.vn` hoặc `www.noithanhchu.vn`), bấm Save.
5. Vào trang quản lý tên miền (nơi bạn mua tên miền) và thêm bản ghi DNS:
   - Tên miền gốc (`noithanhchu.vn`): 4 bản ghi **A** trỏ tới
     `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
     (tuỳ chọn thêm 4 bản ghi **AAAA**: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`).
   - Tên miền con `www`: bản ghi **CNAME** trỏ tới `<tên-bạn>.github.io`.
6. Đợi DNS cập nhật (vài phút tới vài giờ), quay lại Settings › Pages và đánh dấu **Enforce HTTPS**.

Nên xác minh tên miền với GitHub (Settings của tài khoản › Pages › Add a domain) để người khác không chiếm được tên miền của bạn trên GitHub Pages.

Khi dùng luồng GitHub Actions, **không cần** file `CNAME` trong kho; tên miền lưu trong phần Settings.

## Cách 2: Netlify

1. Đăng nhập Netlify › **Add new site › Import an existing project** › chọn kho GitHub.
2. File `netlify.toml` đã đặt sẵn thư mục đăng là `web`, không có lệnh build. Bấm Deploy.
3. Gắn tên miền: **Domain management › Add a domain**, làm theo bản ghi DNS Netlify hiển thị (thường là CNAME `www` trỏ tới `<tên-site>.netlify.app`, và bản ghi cho tên miền gốc theo hướng dẫn của Netlify).

## Cách 3: Vercel

1. Vercel › **Add New › Project** › chọn kho.
2. File `vercel.json` đã đặt thư mục đầu ra là `web` và không build. Bấm Deploy.
3. **Settings › Domains › Add**, nhập tên miền và thêm đúng các bản ghi DNS mà Vercel hiển thị.

## Cách 4: Cloudflare Pages

1. Cloudflare › **Workers & Pages › Create › Pages › Connect to Git** › chọn kho.
2. Build command: để trống. Build output directory: `web`.
3. **Custom domains › Set up a custom domain**. Nếu tên miền đang dùng DNS của Cloudflare thì nó tự thêm bản ghi; nếu không, thêm CNAME trỏ tới `<tên-dự-án>.pages.dev`.

## Sau khi có tên miền

- Mở `https://tên-miền-của-bạn` bằng Chrome trên điện thoại: menu ⋮ › **Thêm vào màn hình chính** để có biểu tượng như app.
- Trang họp ở `https://tên-miền-của-bạn/hop.html`.
- Mỗi lần sửa code, tăng `VERSION` trong `web/sw.js` rồi push, để máy người dùng lấy bản mới.
