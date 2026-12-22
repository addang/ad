// Icon máy ảnh hoạt hình, mỗi filter một loại máy riêng: viền đen dày, màu phẳng, bo tròn, nền pastel.
const INK = '#1d1b1c', CREAM = '#fff3dd', DARK = '#3a3d46', GREY = '#9498a3', WHITE = '#ffffff', RED = '#f0574a', YELLOW = '#ffd257';

const box = (x, y, w, h, r, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const path = (d, fill = 'none') => `<path d="${d}" fill="${fill}"/>`;
const shine = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.200"/>`;
const flat = (...shapes) => `<g stroke="none">${shapes.join('')}</g>`;
const lens = (x, y, r, outer, inner = GREY) => dot(x, y, r, outer) + dot(x, y, r * 0.7, inner) + dot(x, y, r * 0.43, INK)
  + shine(`M${x - r * 0.22} ${y - r * 0.02}A${r * 0.24} ${r * 0.24} 0 0 1 ${x + r * 0.02} ${y - r * 0.24}`);
const finder = (x, y, w = 16, h = 11) => box(x, y, w, h, 2.5, DARK) + shine(`M${x + w - 6.500} ${y + h - 3.500}l3-4`);

// id: [màu nền, hình vẽ]
const CAMERAS = {
  // Máy trắng trơn
  '': ['#e6e8ec', box(18, 12, 16, 11, 3, GREY) + box(5, 19, 90, 54, 11, WHITE) + lens(50, 46, 19, '#dfe2e7') + finder(73, 27, 14, 10)],
  // Máy cơ SLR, chóp lăng kính nhọn, ống kính to
  portra: ['#d9e8fb', box(11, 16, 14, 11, 3, DARK) + box(75, 13, 14, 13, 3, YELLOW)
    + path('M13 24H30L41 6H59L70 24H87Q95 24 95 32V65Q95 73 87 73H13Q5 73 5 65V32Q5 24 13 24Z', CREAM)
    + path('M5 38H95V60H5Z', '#f9a57e') + box(42, 11, 16, 8, 2, DARK) + lens(50, 48, 25, '#fde0c8') + dot(18, 31, 3, RED)],
  // Máy du lịch nhỏ gọn
  gold: ['#ffe9b0', box(16, 12.5, 14, 10, 3, RED)
    + path('M14 20H32L37 11Q38.500 8.500 41.500 8.500H62.500Q65.500 8.500 67 11L72 20H86Q95.500 20 95.500 29V64Q95.500 73.500 86 73.500H14Q4.500 73.500 4.500 64V29Q4.500 20 14 20Z', '#ffc93f')
    + path('M4.500 37H19Q25 37 25 43V59Q25 65 19 65H4.500Z', '#ee9a9a') + dot(44, 15.5, 3.5, GREY) + finder(74, 26) + lens(50, 46, 20.5, '#ffe48f') + dot(75, 62, 3.2, '#ee9a9a')],
  // Máy rangefinder phẳng, núm xoay trên nóc
  superia: ['#d3f0cf', box(12, 11, 18, 11, 3, CREAM) + box(38, 14, 9, 8, 2, RED) + box(70, 9, 19, 13, 3, CREAM)
    + box(4, 20, 92, 53, 8, CREAM) + path('M4 37H96V63H4Z', '#6fbf73') + finder(12, 24, 13, 8) + finder(74, 24, 13, 8) + box(34, 24, 9, 7, 2, YELLOW) + lens(56, 49, 18, '#f7cfcf')],
  // Máy đồ chơi, chụp vuông trên nóc, thân hai màu
  ektar: ['#ffd3cf', box(28, 5, 44, 19, 5, YELLOW) + finder(36, 10, 28, 9)
    + box(8, 22, 84, 52, 14, '#ef4f45') + path('M8 37V36Q8 22 22 22H78Q92 22 92 36V37Z', '#ffb7ae') + lens(50, 49, 20, CREAM, '#ffb7ae') + box(16, 45, 8, 18, 4, CREAM) + dot(81, 56, 4, YELLOW)],
  // Máy quay phim, hai cuộn phim
  cinestill: ['#c9edf0', dot(31, 19, 16, '#f7bd45') + dot(31, 19, 5, DARK) + dot(61, 21, 13, '#f0786a') + dot(61, 21, 4, DARK)
    + path('M70 46L94 35V69L70 58Z', DARK) + box(13, 35, 60, 38, 7, '#3f9fb0') + box(4, 43, 10, 12, 3, DARK) + box(22, 44, 25, 13, 3, CREAM) + dot(60, 50, 4.5, RED) + path('M23 65H47')],
  // Máy lấy liền mini tròn trĩnh
  selfie: ['#ffe0ea', box(17, 7, 66, 68, 20, '#ff9fbd') + box(56, 14, 17, 12, 4, WHITE) + dot(31, 21, 5.5, DARK) + lens(50, 46, 20, WHITE, '#ffd0de') + dot(25, 41, 3.6, YELLOW)
    + path('M69 66c-7-4-6-9-3-9q2 0 3 2.500q1-2.500 3-2.500c3 0 4 5-3 9z', RED)],
  // Máy hai ống kính đứng
  pastel: ['#e8dcff', box(24, 26, 8, 10, 2.5, '#8fd3cf') + box(24, 52, 8, 10, 2.5, '#8fd3cf') + box(68, 40, 9, 15, 3, YELLOW)
    + box(33, 71, 9, 7, 2, CREAM) + box(58, 71, 9, 7, 2, CREAM) + path('M33 15L29 2H71L67 15Z', '#f9c5dc') + box(29, 13, 42, 61, 7, '#a98be0')
    + lens(50, 30, 12.5, CREAM, '#d9c9fa') + lens(50, 57, 13.5, CREAM, '#d9c9fa')],
  // Máy gập có ống xếp
  kdrama: ['#cfdcf3', box(40, 4, 20, 12, 3, GREY) + box(13, 9, 14, 9, 3, YELLOW) + box(5, 15, 90, 55, 9, '#35507f')
    + path('M22 20H78V65H22Z', '#8fb0dd') + path('M28 25H72V60H28Z', '#b4cbec') + path('M22 20L34 30M78 20L66 30M22 65L34 55M78 65L66 55') + path('M34 30H66V55H34Z', CREAM)
    + lens(50, 42.5, 11, WHITE) + path('M36 70H64L60 77H40Z', GREY)],
  // Máy số mỏng thời 2000, có sao dán
  kpop: ['#fff3a8', box(15, 14, 20, 10, 4, '#64dcd8') + box(3, 21, 94, 49, 15, '#ff62ad') + lens(68, 45, 20, '#ffd3e8', '#8a63dc') + box(36, 28, 12, 8, 3, WHITE)
    + path('M25 36l3.700 7.500 8.300 1.200-6 5.800 1.400 8.200-7.400-3.900-7.400 3.900 1.400-8.200-6-5.800 8.300-1.200z', YELLOW)],
  // Máy hộp gỗ có quai
  cafe: ['#f3dcc3', path('M33 18V11Q33 3 41 3H59Q67 3 67 11V18H60V12Q60 10 58 10H42Q40 10 40 12V18Z', '#6b4633') + box(74, 41, 11, 7, 3, YELLOW)
    + box(23, 16, 53, 59, 6, '#a56a43') + box(30, 23, 39, 45, 4, '#e2b98b') + box(34, 27, 11, 9, 2, DARK) + box(54, 27, 11, 9, 2, DARK) + lens(49.5, 52, 12.5, CREAM, '#6b4633')],
  // Ống kính hình hoa anh đào
  sakura: ['#ffdfe6', box(17, 13, 16, 11, 5, '#9ed08e') + box(70, 13, 13, 11, 5, WHITE) + box(4, 20, 92, 53, 19, '#fff6f7')
    + [0, 1, 2, 3, 4].map(i => dot((50 + 14.5 * Math.sin(i * 1.2566)).toFixed(1), (46.5 - 14.5 * Math.cos(i * 1.2566)).toFixed(1), 10.5, '#ff8fb0')).join('')
    + flat(dot(50, 46.5, 14, '#ff8fb0')) + dot(50, 46.5, 11, '#ffe48f') + dot(50, 46.5, 6.5, INK) + shine('M47 46a3 3 0 0 1 2.500-3') + dot(17, 38, 3, '#ff8fb0') + dot(83, 57, 3, '#ff8fb0')],
  // Máy khổ trung vuông, nắp ngắm trên nóc
  pro400h: ['#cdf1e2', path('M28 25L23 6H73L68 25Z', '#41766a') + path('M35 25L32 12H64L61 25Z', '#e6fff4') + box(14, 38, 9, 17, 3, GREY) + box(73, 42, 9, 8, 2, GREY) + dot(86, 46, 7, YELLOW)
    + box(20, 23, 56, 51, 6, '#6ecfae') + lens(48, 49, 21.5, WHITE, '#41766a') + dot(69, 30, 2.6, RED)],
  // Máy mèo
  anime: ['#d2edff', path('M10 32L15 4L39 21Z', '#4fb6ee') + path('M90 32L85 4L61 21Z', '#4fb6ee') + flat(path('M16 22L18.500 11L28 19Z', '#ffb3cf') + path('M84 22L81.500 11L72 19Z', '#ffb3cf'))
    + box(6, 19, 88, 55, 20, '#4fb6ee') + lens(50, 51, 17.5, WHITE, YELLOW) + flat(dot(24, 40, 4, INK) + dot(76, 40, 4, INK) + dot(20, 54, 5.5, '#ffb3cf') + dot(80, 54, 5.5, '#ffb3cf'))],
  // Máy gỗ cổ trên chân ba
  kyoto: ['#f8d8c4', path('M43 54L22 78H29L52 56Z', '#8a4b32') + path('M57 54L78 78H71L48 56Z', '#8a4b32') + box(46.5, 54, 7, 24, 1, '#8a4b32')
    + path('M27 10L66 18V42L27 50Z', '#c2452f') + path('M35 12V48M43 14V46M51 15.500V44.500M59 17V43') + box(15, 5, 13, 49, 3, '#e3a15e') + box(64, 11, 10, 41, 3, '#e3a15e')
    + box(74, 21, 14, 19, 3, YELLOW) + box(12, 50, 66, 8, 3, '#8a4b32')],
  // Máy gắn đèn flash
  tokyo: ['#ded3ff', box(43, 15, 16, 10, 1, GREY) + box(29, 1, 44, 17, 4, '#2c2b52') + box(35, 5, 32, 9, 2, '#fff7b5') + box(5, 23, 90, 51, 8, '#5b45b8') + path('M5 31Q5 23 13 23H27V74H13Q5 74 5 66Z', '#2c2b52')
    + lens(58, 48.5, 20.5, '#ff6fb5', '#63e2ea') + path('M18 34L11 49H16L14 62L22 45H17Z', '#ffe14d') + dot(87, 31, 3, '#63e2ea')],
  // Máy lấy liền sọc cầu vồng
  polaroid: ['#fbe9cf', box(70, 6, 13, 9, 3, RED) + path('M22 12H78Q84 12 85 18L88 43H12L15 18Q16 12 22 12Z', '#e9dcc6') + box(6, 41, 88, 33, 7, WHITE)
    + flat(path('M41 42.500h4.500v14h-4.500z', '#ef5b4c'), path('M45.500 42.500h4.500v14h-4.500z', '#f7a13d'), path('M50 42.500h4.500v14h-4.500z', '#ffd45c'), path('M54.500 42.500h4.500v14h-4.500z', '#4fb5c9'))
    + box(17, 58, 66, 7, 3, DARK) + box(20, 18, 14, 12, 2.5, WHITE) + finder(68, 19, 13, 10) + lens(50, 28, 14.5, '#d3cbbb')],
  // Máy dùng một lần
  disposable: ['#dcefb5', dot(80, 21, 9, DARK) + box(18, 14.5, 12, 8, 3, RED) + box(4, 20, 92, 52, 5, '#ffd03f') + path('M4 50Q19 40 34 50T64 50T96 46V67Q96 72 91 72H9Q4 72 4 67Z', '#2f9e6b')
    + box(66, 27, 23, 15, 3, WHITE) + path('M79 29l-4 5h5l-4 5') + finder(41, 24, 17, 9) + path('M17 26l1.800 4 4.200.400-3.200 2.800 1 4.200-3.800-2.200-3.800 2.200 1-4.200-3.200-2.800 4.200-.400z', RED) + lens(48, 52, 14, CREAM)],
  // Máy chụp dưới nước mùa hè
  faded: ['#ffe3c2', box(1, 25, 14, 37, 7, '#58b9b4') + box(85, 25, 14, 37, 7, '#58b9b4') + box(63, 6, 15, 12, 4, RED) + box(11, 13, 78, 61, 17, '#f7a35c') + box(37, 18, 26, 9, 4, '#d6f3f1')
    + lens(50, 49, 20.5, '#ffdcae', '#58b9b4') + dot(22, 25, 2.6, CREAM) + dot(78, 25, 2.6, CREAM) + dot(22, 62, 2.6, CREAM) + dot(78, 62, 2.6, CREAM)],
  // Máy thập niên 50 với đèn chớp chóa tròn
  kodachrome: ['#ffd9a8', box(14, 34, 11, 41, 4, DARK) + box(22, 64, 20, 9, 3, GREY) + dot(20, 21, 18.5, '#e3e8ee') + dot(20, 21, 11, '#fff3a6') + dot(20, 21, 4, WHITE)
    + box(50, 22, 26, 13, 4, CREAM) + finder(55, 25, 15, 7) + box(82, 26, 10, 8, 2, YELLOW) + box(36, 32, 61, 42, 8, '#dd3a30') + path('M36 42V40Q36 32 44 32H89Q97 32 97 40V42Z', DARK) + lens(66, 55, 15.5, YELLOW, CREAM)],
  // Máy quay Super 8 cầm tay
  wkw: ['#bfe8dc', path('M36 46H58L54 73Q53.500 78 49 78H40Q35 78 35 73Z', '#26302f') + box(4, 17, 19, 12, 4, DARK) + box(20, 9, 53, 40, 8, '#138a7e') + box(71, 16, 14, 25, 3, GREY) + box(83, 12, 12, 33, 4, RED)
    + dot(39, 29, 12, CREAM) + dot(39, 29, 4, DARK) + box(57, 16, 10, 7, 2, YELLOW) + dot(62, 37, 3.6, RED)],
};

// Bản một màu, nền trong suốt: nét và mảng tối hiện ra theo màu chữ, mảng sáng thì trong suốt.
const tone = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const l = r * 0.3 + g * 0.59 + b * 0.11;
  return l < 0.27 ? '#ffffff' : l < 0.62 ? '#5c5c5c' : '#000000';
};
export function monoCameraIcon(id) {
  const [, drawing] = CAMERAS[id] || CAMERAS[''];
  const shapes = drawing.replace(/#fff(?=")/g, '#000000').replace(/#[0-9a-f]{6}/g, h => tone(h));
  return `<svg viewBox="-2 -1 104 81" aria-hidden="true"><mask id="mono-${id}" maskUnits="userSpaceOnUse" x="-2" y="-1" width="104" height="81"><g stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${shapes}</g></mask><rect x="-2" y="-1" width="104" height="81" fill="currentColor" stroke="none" mask="url(#mono-${id})"/></svg>`;
}

export function cameraIcon(id) {
  const [background, drawing] = CAMERAS[id] || CAMERAS[''];
  return `<svg class="cam" style="background-color:${background}" viewBox="-2 -1 104 81" aria-hidden="true"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${drawing}</g></svg>`;
}
