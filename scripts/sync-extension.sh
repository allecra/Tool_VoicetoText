#!/usr/bin/env sh
# Chép các file dùng chung từ web/ sang extension/ (chạy lại mỗi khi sửa web/js/meeting-core.js, docx.js, pcm-worklet.js hoặc css/app.css).
set -e
cd "$(dirname "$0")/.."
mkdir -p extension/lib
cp web/js/meeting-core.js web/js/pcm-worklet.js web/js/docx.js extension/lib/
cp web/css/app.css extension/lib/app.css
echo "Đã chép file dùng chung sang extension/lib"
