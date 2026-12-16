# Quân cờ / nhân vật

Hiện có `p1`…`p6`: quân chibi lấy từ dự án Tỷ Phú Việt (`tools/art/import-shared-art.py`, DECISIONS D44). Xoá hết
file ở đây thì quân cờ quay về quân 3D vẽ bằng CSS theo màu người chơi. Xem DECISIONS D38.

**Hình (2D, kể cả ảnh động):** thả file vào thư mục này rồi build lại, không cần sửa code.

| Tên file | Dùng cho |
| --- | --- |
| `p1` … `p6` | Ghế 1 … 6 (màu đỏ, xanh dương, xanh lá, vàng, tím, hồng) |
| `default` | Mọi ghế chưa có hình riêng |

Đuôi `.webp`, `.png`, `.gif`, `.svg`, `.jpg`, `.avif` đều được. Nên dùng ảnh nền trong suốt, đứng thẳng, chân ở cạnh
dưới ảnh, tỉ lệ khoảng 3:4 (ví dụ 192×256px). Hình được đặt chân đúng chỗ quân cờ cũ đứng và vẫn nhảy từng ô như cũ.

**Nhân vật 3D thật (sau này):** chỉ cần sửa `client/src/game/Pawn.tsx`. Component đó chỉ lo vẽ quân
(`seat`, `color`, `hop` đổi mỗi lần nhảy); việc quân đứng ô nào, đi từng ô, nhảy, đứng cạnh nhau khi chung ô là của
`Board.tsx` (TokenLayer / usePawnHops) và không phải đụng tới.
