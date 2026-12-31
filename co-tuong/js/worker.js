// Máy tính nước chạy nền để bàn cờ không giật. Nhận {id, k, fen, ms:[nước đã đi], ...}
importScripts('engine.js', 'eval.js', 'coach.js', 'brain.js');
onmessage = e => { const d = e.data; let r; try { r = Brain.run(d); } catch (x) { r = { err: String(x && x.stack || x) }; } postMessage({ id: d.id, r }); };
