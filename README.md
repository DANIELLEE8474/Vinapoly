# Vinapoly · Cờ Tỷ Phú

Cờ tỷ phú phố phường Việt Nam cho 2–6 người, chơi online với bạn bè hoặc chơi chung một máy (có bot).
Luật: `docs/RULES.md` (rule book). Những chỗ rule book để mở đã được chốt trong `docs/DECISIONS.md`.

## Chạy

Cần Node 20+ (https://nodejs.org) và pnpm 9. Lần đầu sau khi clone:

```bash
corepack enable                    # bật pnpm đúng bản ghi trong package.json (chạy 1 lần / máy)
                                   # không bật được corepack (thiếu quyền admin)? thay mỗi `pnpm` bên dưới bằng `npx pnpm@9.15.4`
pnpm install
pnpm build
pnpm start                         # mở http://localhost:8080, chọn "chơi chung máy" để tự test một mình
```

Các lệnh khác:

```bash
pnpm install
pnpm test                          # unit test engine + server
pnpm typecheck
pnpm fuzz                          # 200 ván ngẫu nhiên, kiểm tra bất biến + replay (~2 phút)
pnpm build                         # build client vào packages/client/dist
pnpm start                         # server + client đã build: http://localhost:8080
pnpm dev                           # client dev (hot reload) ở :5173, cần `pnpm start` chạy song song cho online
pnpm e2e                           # Playwright: chơi thật trên trình duyệt (cần pnpm build trước)
```

Bạn bè trong cùng mạng LAN vào `http://<IP máy bạn>:8080`, gõ tên, nhập mã phòng (hoặc mở link phòng).

## Cấu trúc

```
packages/engine   luật chơi thuần (không UI, không mạng, không Date/Math.random), bot, fuzzer
  src/data/       bàn cờ 40 ô + 32 thẻ (+12 thẻ mở rộng): sửa tên/giá ở đây
  src/actions.ts  kiểm tra + áp dụng từng action
  src/resolve.ts  vòng xử lý: di chuyển, ô, thẻ, nợ, phá sản, chuyển lượt
  src/view.ts     bản nhìn cho client (giấu seed, RNG, thứ tự bài)
packages/server   phòng, ghế, token vào lại, bot, đồng hồ lượt, lưu ván (data/rooms), WebSocket
packages/client   React + Vite: trang chủ, sảnh chờ, bàn cờ, chơi chung máy
packages/e2e      Playwright (ảnh chụp ở docs/qa/)
docs/             RULES.md, DECISIONS.md, PROTOCOL.md
```

Một ván = `init` (có seed) + danh sách action: `replay(init, actions)` dựng lại y hệt. Server lưu đúng thứ này.
