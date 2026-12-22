// Hỏi thêm app vào màn hình chính khi đang mở bằng trình duyệt.
const $ = id => document.getElementById(id);
const DONE = 'may-film-installed';

let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
const remember = () => { try { localStorage.setItem(DONE, '1'); } catch { /* chế độ riêng tư */ } };
addEventListener('appinstalled', remember);

const installed = () => {
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) return true;
  try { return localStorage.getItem(DONE) === '1'; } catch { return false; }
};
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function guide() {
  $('installAsk').hidden = true;
  $('installGuide').hidden = false;
  $('stepsApple').hidden = !isApple();
  $('stepsOther').hidden = isApple();
  $('installDone').focus();
}

// Xong khi người dùng đóng hộp thoại; trả về ngay nếu đã có trên màn hình chính.
export function askInstall() {
  if (installed()) return Promise.resolve();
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
