// Bảng bên không tự hỏi quyền micro được, nên mở trang này một lần để Chrome hỏi.
document.getElementById('go').addEventListener('click', async () => {
  const msg = document.getElementById('msg');
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach(t => t.stop());
    msg.textContent = 'Xong. Bạn có thể đóng tab này và quay lại bảng ghi chữ.';
    setTimeout(() => window.close(), 1500);
  } catch (e) {
    msg.textContent = 'Chưa được cấp quyền. Bấm biểu tượng ổ khoá trên thanh địa chỉ, bật Micro rồi bấm lại.';
  }
});
