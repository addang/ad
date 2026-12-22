// Icon máy ảnh hoạt hình cho từng filter: viền đen dày, màu phẳng, bo tròn.
const INK = '#1d1b1c', CREAM = '#fdf1dc', DARK = '#33363d', GREY = '#8d919b';

const box = (x, y, w, h, r, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const shine = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.200"/>`;

const lens = (x, y, r, outer, inner) => dot(x, y, r, outer) + dot(x, y, r * 0.72, inner) + dot(x, y, r * 0.46, INK)
  + shine(`M${x - r * 0.22} ${y - r * 0.02}A${r * 0.24} ${r * 0.24} 0 0 1 ${x + r * 0.02} ${y - r * 0.24}`);
const finder = (x, y, w = 17, h = 11) => box(x, y, w, h, 2.5, DARK) + shine(`M${x + w - 6.500} ${y + h - 3.500}l3-4`);

const SHELL = 'M14 20H32L37 11Q38.500 8.500 41.500 8.500H62.500Q65.500 8.500 67 11L72 20H86Q95.500 20 95.500 29V64Q95.500 73.500 86 73.500H14Q4.500 73.500 4.500 64V29Q4.500 20 14 20Z';
const shell = fill => `<path d="${SHELL}" fill="${fill}"/>`;

// a: màu chính, b: màu phụ, c: màu nhấn, r: vòng ống kính
const BODIES = {
  compact: ({ a, b, c, r }) => box(16, 12.5, 14, 10, 3, c) + shell(a)
    + `<path d="M4.500 37H19Q25 37 25 43V59Q25 65 19 65H4.500Z" fill="${b}"/>`
    + dot(44, 15.5, 3.5, GREY) + finder(74, 26) + lens(50, 46, 20.5, r, GREY) + dot(75, 62, 3.2, b),
  range: ({ a, b, c, r }) => box(15, 13, 13, 9, 3, DARK) + box(74, 14, 12, 8, 3, c) + shell(b)
    + `<path d="M4.500 41H95.500V64Q95.500 73.500 86 73.500H14Q4.500 73.500 4.500 64Z" fill="${a}"/>`
    + box(41, 12.5, 20, 9, 2.5, c) + dot(27, 30.5, 3.2, CREAM) + box(13, 47, 9, 20, 4.5, CREAM)
    + finder(75, 26) + lens(51, 47, 21.5, r, b),
  retro: ({ a, b, c, r }) => box(17, 9, 9, 6, 2, c) + box(13, 13.5, 17, 9, 3, c) + shell(CREAM)
    + box(4.5, 37, 91, 27, 0, a) + `<ellipse cx="20" cy="29" rx="5" ry="3.800" fill="${b}"/>`
    + finder(75, 24.5) + lens(51, 46, 23.5, r, b),
  slr: ({ a, b, c, r }) => box(0.5, 29, 7, 10, 2.5, c) + box(92.5, 29, 7, 10, 2.5, c)
    + box(12, 14, 11, 8, 2.5, DARK) + box(78, 13, 13, 9, 3, DARK) + shell(CREAM)
    + `<path d="M4.500 36H95.500V64Q95.500 73.500 86 73.500H14Q4.500 73.500 4.500 64Z" fill="${a}"/>`
    + `<path d="M4.500 36H27V73.500H14Q4.500 73.500 4.500 64Z" fill="${b}"/>`
    + box(41, 12, 21, 9.5, 2.5, c) + dot(24, 28, 3.2, '#ef5b4c') + finder(75, 23.5, 16, 9) + lens(52, 47, 22.5, r, GREY),
  tlr: ({ a, b, c, r }) => box(25.5, 26, 7, 10, 2.5, c) + box(25.5, 52, 7, 10, 2.5, c) + box(67.5, 23, 8, 7, 2.5, CREAM) + box(67.5, 44, 8, 13, 3, CREAM)
    + box(35, 71, 8, 6.5, 2, CREAM) + box(57, 71, 8, 6.5, 2, CREAM)
    + box(33, 2.5, 34, 13, 4, b) + box(38, 5.5, 24, 6, 2.5, CREAM) + box(30, 13.5, 40, 60, 6, b) + box(34.5, 18, 31, 51, 4, a)
    + lens(50, 31, 11.5, r, GREY) + lens(50, 56, 11.5, r, GREY) + dot(39, 43.5, 2.4, CREAM) + dot(61, 43.5, 2.4, c),
  instant: ({ a, b, c, r }) => box(70, 7, 12, 8, 3, c)
    + `<path d="M22 12H78Q84 12 85 18L88 43H12L15 18Q16 12 22 12Z" fill="${a}"/>` + box(6, 41, 88, 33, 7, b)
    + '<g stroke="none"><path d="M42 42.500h4v14h-4z" fill="#ef5b4c"/><path d="M46 42.500h4v14h-4z" fill="#f7a13d"/><path d="M50 42.500h4v14h-4z" fill="#ffd45c"/><path d="M54 42.500h4v14h-4z" fill="#4fb5c9"/></g>'
    + box(17, 58, 66, 7, 3, DARK) + box(21, 18, 14, 11, 2.5, CREAM) + finder(67, 19, 14, 10) + lens(51, 28, 14.5, r, GREY),
  disposable: ({ a, b, c, r }) => box(72, 12, 15, 11, 3, DARK) + box(18, 14.5, 12, 8, 3, c) + box(5, 19, 90, 54, 6, a)
    + `<path d="M5 52Q20 42 34 52T64 52T95 48V67Q95 73 89 73H11Q5 73 5 67Z" fill="${b}"/>`
    + box(69, 26, 20, 14, 3, CREAM) + shine('M75 36l5-6') + finder(42, 23, 17, 9) + dot(16, 32, 4, c) + lens(50, 51, 15, r, GREY),
};

const LOOKS = {
  '': ['compact', { a: '#f4f2ee', b: '#cfd2d6', c: '#8d919b', r: '#dfe1e4' }],
  portra: ['slr', { a: '#f7b08a', b: '#4b4e57', c: '#fbd15b', r: '#fde0c8' }],
  gold: ['compact', { a: '#fcd05c', b: '#e79f9f', c: '#ef5b4c', r: '#fde08d' }],
  superia: ['retro', { a: '#a5d39b', b: '#c9ccd2', c: '#f4bd42', r: '#f5cdcb' }],
  ektar: ['range', { a: '#f0695c', b: '#f7bdbb', c: '#fcd05c', r: '#fbe3a0' }],
  cinestill: ['tlr', { a: '#5e9bb0', b: '#4a5560', c: '#f4bd42', r: '#fdf1dc' }],
  selfie: ['compact', { a: '#fbc4cf', b: '#fdf1dc', c: '#f27f93', r: '#fde4e6' }],
  pastel: ['retro', { a: '#cdbdf0', b: '#f9d3e2', c: '#8fd3cf', r: '#e6defa' }],
  kdrama: ['range', { a: '#5f7fae', b: '#c4d5ea', c: '#f7bdbb', r: '#e4ecf6' }],
  kpop: ['slr', { a: '#f576b4', b: '#7a5bd0', c: '#6fe0dc', r: '#ffd0e6' }],
  cafe: ['tlr', { a: '#c99567', b: '#6f4b37', c: '#f7b08a', r: '#fbe5c6' }],
  sakura: ['range', { a: '#f8a6bd', b: '#fde4ea', c: '#a5d39b', r: '#fff3f5' }],
  pro400h: ['slr', { a: '#8fd6b8', b: '#53786c', c: '#f7bdbb', r: '#dcf4e8' }],
  anime: ['compact', { a: '#7fcdf3', b: '#fde08d', c: '#f576b4', r: '#d6f0fc' }],
  kyoto: ['retro', { a: '#e0785a', b: '#f3d3a4', c: '#7f9f5d', r: '#fbe5c6' }],
  tokyo: ['tlr', { a: '#7a5bd0', b: '#2f2f55', c: '#ff6fb5', r: '#9fe8ee' }],
  polaroid: ['instant', { a: '#fdf1dc', b: '#fffaf0', c: '#ef5b4c', r: '#d9d4ca' }],
  disposable: ['disposable', { a: '#fcd05c', b: '#4f9f78', c: '#ef5b4c', r: '#fdf1dc' }],
  faded: ['compact', { a: '#eacb9b', b: '#d98f68', c: '#8fb3a7', r: '#f7e6c8' }],
  kodachrome: ['slr', { a: '#e4483c', b: '#33363d', c: '#fcd05c', r: '#fcd05c' }],
  wkw: ['range', { a: '#2f8f86', b: '#a9d6c3', c: '#ef5b4c', r: '#f4bd42' }],
};

export function cameraIcon(id) {
  const [body, colors] = LOOKS[id] || LOOKS[''];
  return `<svg class="cam" viewBox="-2 -1 104 81" aria-hidden="true"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${BODIES[body](colors)}</g></svg>`;
}
