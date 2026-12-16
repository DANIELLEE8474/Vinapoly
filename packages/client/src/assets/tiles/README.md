# Hình các ô (bộ tên đường)

Thả file ảnh vào thư mục này, **đặt tên đúng mã bên dưới** (đuôi nào cũng được: `.webp`, `.png`, `.jpg`, `.svg`,
`.gif`, `.avif`), rồi build lại (`pnpm build`). Không cần sửa code. Ô chưa có hình thì vẫn hiện như cũ (ô đất: chỉ
chữ; ô khác: icon). Xem DECISIONS D38.

Hình hiện ở 3 chỗ: trên ô bàn cờ (khoảng 42% chiều cao ô), banner trên thẻ ô đất, thẻ đất trong HUD. Nên dùng ảnh
ngang khoảng 4:3, rộng 400–600px, `.webp` cho nhẹ. Ô góc (Bắt đầu, Nhà tù, Bãi đậu xe, Vào tù) hiện vừa khung, không cắt.

Hình cắt nền trong suốt (vật thể, không phải cảnh) đặt ở `../props/` với cùng mã: nó thắng hình ở đây và hiện
nguyên hình, không cắt (DECISIONS D44; hiện có `bat-dau`, `nha-tu-tham-tu`, `co-hoi`, `khi-van`, `thue-thu-nhap`,
`thue-xa-xi`).

Ô đất khi bật "Tên đất theo danh lam thắng cảnh" lấy hình ở `../landmarks/` (mã riêng).

| Mã (tên file) | Ô | Vị trí trên bàn |
| --- | --- | --- |
| `bat-dau` | Bắt đầu | 0 |
| `de-la-thanh` | Đê La Thành | 1 |
| `khi-van` | Khí vận | 2, 17, 33 |
| `kim-ma` | Kim Mã | 3 |
| `thue-thu-nhap` | Thuế thu nhập | 4 |
| `ben-xe-my-dinh` | Bến xe Mỹ Đình | 5 |
| `giai-phong` | Giải Phóng | 6 |
| `co-hoi` | Cơ hội | 7, 22, 36 |
| `lang` | Láng | 8 |
| `nguyen-trai` | Nguyễn Trãi | 9 |
| `nha-tu-tham-tu` | Nhà tù / Thăm tù | 10 |
| `cau-giay` | Cầu Giấy | 11 |
| `cong-ty-dien-luc` | Công ty Điện lực | 12 |
| `xuan-thuy` | Xuân Thủy | 13 |
| `pham-hung` | Phạm Hùng | 14 |
| `ga-ha-noi` | Ga Hà Nội | 15 |
| `kim-lien` | Kim Liên | 16 |
| `ba-trieu` | Bà Triệu | 18 |
| `hai-ba-trung` | Hai Bà Trưng | 19 |
| `bai-dau-xe-mien-phi` | Bãi đậu xe miễn phí | 20 |
| `ly-thuong-kiet` | Lý Thường Kiệt | 21 |
| `trang-tien` | Tràng Tiền | 23 |
| `hang-bai` | Hàng Bài | 24 |
| `ga-sai-gon` | Ga Sài Gòn | 25 |
| `nam-ky-khoi-nghia` | Nam Kỳ Khởi Nghĩa | 26 |
| `le-loi` | Lê Lợi | 27 |
| `cong-ty-cap-nuoc` | Công ty Cấp nước | 28 |
| `le-duan` | Lê Duẩn | 29 |
| `vao-tu` | Vào tù | 30 |
| `ham-nghi` | Hàm Nghi | 31 |
| `pasteur` | Pasteur | 32 |
| `ton-duc-thang` | Tôn Đức Thắng | 34 |
| `ben-xe-mien-dong` | Bến xe Miền Đông | 35 |
| `nguyen-hue` | Nguyễn Huệ | 37 |
| `thue-xa-xi` | Thuế xa xỉ | 38 |
| `dong-khoi` | Đồng Khởi | 39 |

Mã sinh từ tên ô bỏ dấu (`artKey` trong `engine/src/data/landmarks.ts`). Đổi tên ô trong `board.ts` thì mã đổi theo.
