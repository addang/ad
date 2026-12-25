// Hỏi thêm app vào màn hình chính khi đang mở bằng trình duyệt.
const $ = id => document.getElementById(id);
// Lưu thời điểm đã thêm. Xóa icon thì ghi nhớ này vẫn còn, nên không được tin mãi:
// Chrome báo "cài được" nghĩa là chưa có icon, còn iPhone không báo gì nên sau 7 ngày hỏi lại.
const DONE = 'may-film-added', KEEP = 7 * 24 * 3600 * 1000;

const remember = () => { try { localStorage.setItem(DONE, Date.now()); } catch { /* chế độ riêng tư */ } };
const forget = () => { try { localStorage.removeItem(DONE); } catch { /* chế độ riêng tư */ } };
const remembered = () => { try { return Date.now() - localStorage.getItem(DONE) < KEEP; } catch { return false; } };
export const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches;

let installEvent = null, ready = false, shown = false;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installEvent = e;
  if (!remembered()) return;
  forget();
  if (ready) askInstall();
});
addEventListener('appinstalled', remember);

export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function guide() {
  $('installAsk').hidden = true;
  $('installGuide').hidden = false;
  $('stepsApple').hidden = !isApple();
  $('stepsOther').hidden = isApple();
  $('installDone').focus();
}

// Xong khi người dùng đóng hộp thoại; trả về ngay nếu đã có trên màn hình chính.
export function askInstall() {
  ready = true;
  if (shown || standalone() || remembered()) return Promise.resolve();
  shown = true;
  return new Promise(resolve => {
    const dialog = $('install');
    const close = () => { if (dialog.open) dialog.close(); };
    dialog.addEventListener('close', () => resolve(), { once: true });
    $('installNo').onclick = $('installClose').onclick = close;
    $('installDone').onclick = () => { remember(); close(); };
    $('installYes').onclick = async () => {
      if (!installEvent) { guide(); return; }
      const e = installEvent;
      installEvent = null;
      e.prompt();
      const { outcome } = await e.userChoice;
      if (outcome === 'accepted') remember();
      close();
    };
    dialog.showModal();
  });
}
