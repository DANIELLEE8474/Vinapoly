# Hình ô đất (bộ tên danh lam thắng cảnh)

Dùng khi phòng bật "Tên đất theo danh lam thắng cảnh" (D37). Thả ảnh vào đây, **tên file = mã bên dưới** (đuôi
`.webp`, `.png`, `.jpg`, `.svg`, `.gif`, `.avif` đều được), rồi build lại. Không cần sửa code; chưa có hình thì ô
vẫn hiện như cũ. Kích thước gợi ý như `../tiles/README.md` (ảnh ngang ~4:3, rộng 400–600px). Xem DECISIONS D38.

Các ô không phải đất (bến xe, công ty, Cơ hội, Khí vận, thuế, ô góc) dùng chung hình ở `../tiles/`.

| Mã (tên file) | Ô | Vị trí trên bàn |
| --- | --- | --- |
| `ha-giang` | Hà Giang (Cột cờ Lũng Cú) | 1 |
| `cao-bang` | Cao Bằng (Thác Bản Giốc) | 3 |
| `dien-bien` | Điện Biên (Đồi A1) | 6 |
| `moc-chau` | Mộc Châu (Đồi chè trái tim) | 8 |
| `sa-pa` | Sa Pa (Đỉnh Fansipan) | 9 |
| `ninh-binh` | Ninh Bình (Tràng An) | 11 |
| `phong-nha` | Phong Nha (Động Phong Nha) | 13 |
| `hue` | Huế (Đại Nội) | 14 |
| `mui-ne` | Mũi Né (Đồi cát bay) | 16 |
| `nha-trang` | Nha Trang (Tháp Bà Ponagar) | 18 |
| `da-lat` | Đà Lạt (Hồ Xuân Hương) | 19 |
| `quy-nhon` | Quy Nhơn (Eo Gió) | 21 |
| `hoi-an` | Hội An (Chùa Cầu) | 23 |
| `da-nang` | Đà Nẵng (Cầu Rồng) | 24 |
| `can-tho` | Cần Thơ (Chợ nổi Cái Răng) | 26 |
| `vung-tau` | Vũng Tàu (Hải đăng Vũng Tàu) | 27 |
| `phu-quoc` | Phú Quốc (Bãi Sao) | 29 |
| `cat-ba` | Cát Bà (Vịnh Lan Hạ) | 31 |
| `yen-tu` | Yên Tử (Chùa Đồng) | 32 |
| `ha-long` | Hạ Long (Vịnh Hạ Long) | 34 |
| `sai-gon` | Sài Gòn (Chợ Bến Thành) | 37 |
| `ha-noi` | Hà Nội (Hồ Gươm) | 39 |

Mã nằm ở trường `img` trong `engine/src/data/landmarks.ts`.
