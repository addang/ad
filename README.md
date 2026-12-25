# Linh Đi Cafe

Web app chụp ảnh có filter cho iPhone. Không cần App Store. Ảnh chỉ được xử lý trên máy, không gửi đi đâu.

**Cài lên iPhone** (iOS 15 trở lên): mở trang bằng Safari, bấm Chia sẻ, chọn "Thêm vào MH chính".

## Filter

| Film | Hàn Quốc | Nhật Bản | Vintage |
|---|---|---|---|
| Portra 400 | Da sáng | Sakura | Polaroid SX-70 |
| Gold 200 | Pastel trong | Pro 400H | Máy dùng 1 lần |
| Superia 400 | K-Drama | Anime | Hè phai màu |
| Ektar 100 | K-Pop | Kyoto | Kodachrome 64 |
| CineStill 800T | Cà phê Seoul | Tokyo đêm | Hồng Kông 80s |

Thông số lấy từ [EmulsionPresets](https://github.com/peva3/EmulsionPresets) (MIT). `js/lut.js` mô phỏng gần đúng cách
Lightroom áp các thông số đó, nên màu không giống Lightroom tuyệt đối. Muốn chỉnh filter thì sửa `js/filters.js`.

## Kính lọc

Nút "Kính lọc" mô phỏng kính gắn trước ống kính, mỗi loại có mức kéo riêng: CPL (trời xanh hơn), ND (giảm sáng),
GND (tối dần phía trời), Mist (mờ ảo), Macro (phóng to, nhoè rìa), Star (tia sao quanh đèn). Đây là hiệu ứng phần mềm,
nên CPL không xoá được phản chiếu thật và ND không cứu được vùng đã cháy sáng. Mã nằm trong `js/renderer.js`.

## Chụp và thư viện

Bấm nút chụp là chụp ngay, giữ nút để chụp liên tục. Ảnh tự lưu vào thư viện trong app (IndexedDB) kèm bản gốc chưa filter,
nên đổi filter sau vẫn được. Các ảnh chụp cách nhau dưới 2 phút thuộc cùng một lượt chụp. Bật công tắc "Xóa ảnh" trong
thư viện để soi lượt chụp gần nhất, đánh dấu các tấm hỏng rồi bấm Chốt. Muốn đưa ảnh vào app Ảnh của
iPhone thì bấm "Lưu ảnh"; trình duyệt không cho web app tự ghi vào đó. Xóa app khỏi màn hình chính là mất thư viện này.

## Đổi LUT 64³, 65³ sang 33³

`lut33.html` là công cụ riêng, tự nhận biết và đổi hàng loạt file `.cube` 64³, 65³ thành 33³ ngay trên trình duyệt: chọn hoặc kéo thả nhiều file,
rồi tải về một file ZIP. LUT 65³ giữ nguyên từng con số của file gốc tại
các nút 33³; LUT 64³ không trùng nút nên được nội suy tứ diện.

## Chạy thử

Không cần build: `python3 -m http.server`, rồi mở `http://localhost:8000`. Camera chỉ hoạt động trên HTTPS hoặc localhost.

Giấy phép của preset và font nằm trong `licenses/`.

Hai tỉ lệ dọc 3:4 và 9:16 cho khung ngắm tràn màn hình; bên phải có hai dock dọc:
tên các filter (chạm hoặc lướt ngón tay để chọn) và icon các nhóm.

Xoay ngang điện thoại thì app luôn chụp 16:9 (`layoutWide` trong `js/app.js`). Logo gốc là `icons/icon.svg`;
`icons/logo.svg` là bản nền trong suốt, `icons/start-*.png` là ảnh khởi động cho iPhone 11.
