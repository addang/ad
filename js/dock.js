// Dock dọc bên phải cho khung 9:16: lướt ngón tay thì icon gần ngón phóng to như dock của macOS.
const MAX = 1.9;     // icon dưới ngón tay to gấp mấy lần lúc nghỉ
const REACH = 2.6;   // độ rộng vùng phóng, tính bằng số icon
const LARGEST = 40, DIVIDER = 13, PAD = 6, LINGER = 650;

// slide(item): ngón tay lướt tới icon khác. pick(item): nhấc tay trên icon.
export function createDock(root, { slide, pick }) {
  const pill = document.createElement('i'), label = document.createElement('b');
  let items = [], size = LARGEST, top = 0;
  let u = 0, amount = 0, target = 0, frame = 0, active = -1, down = false, timer;

  const gap = i => (items[i].divider ? DIVIDER : 0); // khoảng trống trước icon i
  const restTop = i => { let y = 0; for (let j = 0; j <= i; j++) y += gap(j) + (j < i ? size : 0); return y; };
  const nearest = y => {
    let best = 0;
    items.forEach((_, i) => { if (Math.abs(y - restTop(i) - size / 2) < Math.abs(y - restTop(best) - size / 2)) best = i; });
    return best;
  };

  function draw() {
    if (!items.length) return;
    const scale = items.map((_, i) => {
      const d = Math.min(1, Math.abs(u - restTop(i) - size / 2) / (size * REACH));
      return 1 + (MAX - 1) * amount * Math.cos(d * Math.PI / 2) ** 2;
    });
    const tops = [];
    let y = 0;
    scale.forEach((s, i) => { y += gap(i); tops.push(y); y += size * s; });
    // Điểm dưới ngón tay đứng yên, các icon khác dạt ra hai phía.
    const k = nearest(u), at = Math.min(size, Math.max(0, u - restTop(k)));
    const shift = top + restTop(k) + at - tops[k] - at * scale[k];
    items.forEach((it, i) => {
      it.el.style.transform = `translateY(${tops[i] + shift}px) scale(${scale[i] / MAX})`;
    });
    pill.style.transform = `translateY(${shift - PAD}px)`;
    pill.style.height = `${y + PAD * 2}px`;
    label.style.opacity = active < 0 ? 0 : amount;
    if (active >= 0) label.style.transform = `translateY(${tops[active] + shift + size * scale[active] / 2}px) translateY(-50%)`;
  }

  let last = 0;
  function tick(now) {
    // Theo thời gian thực, máy chậm hay nhanh đều thu phóng như nhau.
    amount += (target - amount) * (1 - Math.exp(-Math.max(0, now - last) / 50));
    last = now;
    if (Math.abs(target - amount) < 0.01) amount = target;
    frame = amount === target ? 0 : requestAnimationFrame(tick);
    draw();
  }
  function grow(to) {
    target = to;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) amount = to;
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }

  function follow(e) {
    clearTimeout(timer);
    u = Math.min(restTop(items.length - 1) + size, Math.max(0, e.clientY - root.getBoundingClientRect().top - top));
    const k = nearest(u);
    if (k !== active) {
      active = k;
      label.textContent = items[k].name;
      if (down) slide(items[k]);
    }
    grow(1);
  }
  const rest = () => { active = -1; grow(0); };

  root.addEventListener('pointerdown', e => {
    if (down || e.button) return;
    root.setPointerCapture(e.pointerId);
    down = true;
    active = -1;
    follow(e);
  });
  root.addEventListener('pointermove', e => { if (e.isPrimary && (down || e.pointerType === 'mouse')) follow(e); });
  const lift = e => {
    if (!down || !e.isPrimary) return;
    down = false;
    clearTimeout(timer);
    timer = setTimeout(rest, LINGER); // để tên filter đọc kịp
    if (e.type === 'pointerup' && active >= 0) pick(items[active]);
  };
  root.addEventListener('pointerup', lift);
  root.addEventListener('pointercancel', lift);
  root.addEventListener('pointerleave', () => { if (!down) { clearTimeout(timer); timer = setTimeout(rest, 120); } });
  // Bàn phím, VoiceOver
  root.addEventListener('click', e => {
    const it = !e.detail && items.find(i => i.el === e.target.closest('button'));
    if (it) { slide(it); pick(it); }
  });

  return {
    // list: [{ id, name, icon, divider }]
    set(list) {
      root.textContent = '';
      items = list.map(it => {
        const el = document.createElement('button');
        el.type = 'button';
        el.innerHTML = it.icon;
        el.setAttribute('aria-label', it.name);
        return { ...it, el };
      });
      root.append(pill, ...items.map(it => it.el), label);
    },
    select(test) { for (const it of items) it.el.setAttribute('aria-pressed', !!test(it)); },
    // Nằm gọn giữa hai mốc from..to và lệch xuống dưới cho vừa tầm ngón cái.
    layout(from, to) {
      if (!items.length) return;
      const dividers = items.filter(it => it.divider).length * DIVIDER;
      size = Math.max(18, Math.min(LARGEST, (to - from - dividers - PAD * 2) / (items.length + 2.4)));
      top = to - PAD - size * 1.2 - (items.length * size + dividers);
      root.style.setProperty('--size', `${size * MAX}px`);
      root.style.setProperty('--rest', `${size}px`);
      draw();
    },
  };
}
