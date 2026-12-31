# Linh Đi Cafe

Web app chụp ảnh có filter cho iPhone. Không cần App Store. Ảnh chỉ được xử lý trên máy, không gửi đi đâu.

**Cài lên iPhone** (iOS 15 trở lên): mở trang bằng Safari, bấm Chia sẻ, chọn "Thêm vào MH chính".

## Filter

Kho mã không kèm filter nào, vì nhiều LUT có bản quyền. Người dùng nạp một file gói từ điện thoại; file chỉ nằm trong máy đó
(IndexedDB `may-film-luts`). Tạo file gói từ thư mục `.cube`, mỗi thư mục con là một nhóm:

    python3 tools/pack.py <thư mục .cube> LinhDiCafe-filter.bin

LUT được đưa về 33x33x33, 8 bit; LUT dành cho V-Log bị bỏ qua. Trong app: Thư viện, kéo xuống cuối, "Nạp bộ filter".
`js/filters.js` chỉ còn công thức của 20 filter đời đầu (từ [EmulsionPresets](https://github.com/peva3/EmulsionPresets), MIT),
để ảnh chụp trước đây không mất màu.

## Kính lọc

Nút "Kính lọc" mô phỏng kính gắn trước ống kính, mỗi loại có mức kéo riêng: CPL (trời xanh hơn), ND (giảm sáng),
GND (tối dần phía trời), Mist (mờ ảo), Macro (phóng to, nhoè rìa), Star (tia sao quanh đèn). Đây là hiệu ứng phần mềm,
nên CPL không xoá được phản chiếu thật và ND không cứu được vùng đã cháy sáng. Mã nằm trong `js/renderer.js`.

## Chụp và thư viện

Bấm nút chụp là chụp ngay, giữ nút để chụp liên tục. Ảnh tự lưu vào thư viện trong app (IndexedDB) kèm bản gốc chưa filter,
nên đổi filter sau vẫn được. Các ảnh chụp cách nhau dưới 2 phút thuộc cùng một lượt chụp. Bật công tắc "Xóa ảnh" trong
thư viện để soi lượt chụp gần nhất, đánh dấu các tấm hỏng rồi bấm Chốt. Muốn đưa ảnh vào app Ảnh của
iPhone thì bấm "Lưu ảnh"; trình duyệt không cho web app tự ghi vào đó. Xóa app khỏi màn hình chính là mất thư viện này.

## Chạy thử

Không cần build: `python3 -m http.server`, rồi mở `http://localhost:8000`. Camera chỉ hoạt động trên HTTPS hoặc localhost.

Giấy phép của preset và font nằm trong `licenses/`.

Hai tỉ lệ dọc 3:4 và 9:16 cho khung ngắm tràn màn hình; bên phải có hai dock dọc:
tên các filter (cuộn và chạm để chọn) và tên các nhóm.

Xoay ngang điện thoại thì app luôn chụp 16:9 (`layoutWide` trong `js/app.js`). Logo gốc là `icons/icon.svg`;
`icons/logo.svg` là bản nền trong suốt, `icons/start-*.png` là ảnh khởi động cho iPhone 11.

## Luyện cờ cùng Đeng Híu (học cờ tướng)

`co-tuong/` là một app riêng, mở ở `/co-tuong/`: dạy cờ tướng bằng thực chiến. Có 245 thế cờ, 10 biến khai cuộc, 23 thế cờ tàn,
máy đấu 8 cấp, nhận xét từng nước và sổ lỗi để ôn lại. Không cần build, không cần mạng sau khi tải.

- `js/engine.js`, `js/eval.js`: luật cờ, ký hiệu nước đi tiếng Việt, máy tính nước. `js/worker.js` chạy phần này ở nền.
- `js/coach.js`: diễn giải nước đi đúng sai thành lời. `js/brain.js`: chấm nước, chọn nước theo cấp.
- `js/data.js`: thế cờ và nước đi rút từ sách "Cờ tướng nhập môn" (Chu Bảo Vị, Đàm Hưng dịch), đã chạy lại bằng máy;
  lời giảng viết riêng, không chép văn của sách.
- `js/board.js`, `js/pieces.js`: bàn cờ và quân cờ SVG. Khung bàn cờ là ảnh người dùng cung cấp.
- `js/store.js`: tiến độ lưu trong máy (localStorage `co-tuong-v1`).
