# Quyết định đã chốt (chờ PO duyệt)

Những chỗ rule book (`docs/RULES.md`) để mở hoặc khó code, mình đã tự chọn một cách để làm tiếp. Mỗi mục ghi
**chọn gì** và **lý do**. Đổi ý thì sửa mục đó và báo, phần code tương ứng ghi ở cuối mỗi mục.

## Luật chơi

**D1. Ai đi trước.** Engine bốc ngẫu nhiên 1 người bằng RNG của ván, thay cho việc mọi người tung xúc xắc so
điểm. Kết quả xác suất như nhau và replay vẫn khớp. (`engine.ts createGame`)

**D2. Đấu giá theo vòng tròn, không theo đồng hồ.** Bắt đầu từ người đang tới lượt, mỗi người lần lượt
*trả giá cao hơn* hoặc *bỏ* (bỏ là ra khỏi phiên). Còn đúng một người giữ giá cao nhất thì người đó thắng; ai
cũng bỏ thì ô vẫn của ngân hàng. Lý do: rule book gợi ý "mỗi lần trả giá đặt lại đồng hồ 10 giây". Kiểu vòng
tròn cho kết quả gần như vậy, nhưng chơi chung máy được, bot dễ làm và test xác định được. Online thì đồng hồ
lượt (mặc định 60 s) tự bấm "Bỏ" cho người hết giờ. Không ai được trả quá tiền mặt đang có. Người 0 đồng không
được mời vào đấu giá. (`resolve.ts startAuction`, `actions.ts bid/pass`)

**D3. Nợ nhiều người cùng lúc.** Thẻ "Trả mỗi người 50" là *một* khoản nợ, chủ nợ là ngân hàng, tiền chia cho
từng người. Phá sản vì thẻ này thì tài sản về **ngân hàng** (rule book: nợ thẻ = nợ ngân hàng), những người kia
không nhận gì. Thẻ "Mỗi người đưa bạn 10" tạo nợ riêng của từng người với người rút thẻ: ai không đủ tiền thì
vào trạng thái nợ, phá sản thì tài sản về người rút thẻ. (`resolve.ts drawCard`)

**D4. Trả nợ tự động.** Khi đang nợ, chỉ cần bán nhà / thế chấp / giao dịch cho tới khi đủ tiền là engine tự
trừ nợ và đi tiếp, không cần bấm "Trả nợ". Được tuyên bố phá sản bất cứ lúc nào đang nợ, kể cả khi vẫn còn gom
được tiền (bỏ cuộc là quyền của người chơi; tài sản vẫn về chủ nợ). (`resolve.ts settle`)

**D5. Phá sản khi đang có nhà.** Mọi nhà/khách sạn được bán về ngân hàng 50% trước, rồi tiền và đất mới chuyển
cho chủ nợ (đúng câu "nhà đã được bán về ngân hàng trước đó"). Phá sản với ngân hàng: đất được giải thế chấp
rồi đấu giá lại từng ô. Bật `noAuction` thì đất chỉ quay về ngân hàng, không đấu giá. (`resolve.ts goBankrupt`)

**D6. Nhận đất đang thế chấp.** Người nhận trả ngay 10% lãi (tự động). Sau đó, tới hết lượt kế tiếp của chính
họ, chuộc chỉ tốn tiền gốc; quá hạn đó thì chuộc phải trả gốc + 10% như thường. Giao dịch chỉ được chấp nhận
nếu sau giao dịch mỗi bên còn đủ tiền trả khoản 10% này, nên giao dịch không bao giờ tạo nợ. Riêng nhận đất do
người khác phá sản: nếu không đủ tiền trả 10% thì người nhận rơi vào trạng thái nợ ngân hàng.
(`PropState.liftAtPar`)

**D7. Bán khách sạn khi ngân hàng thiếu nhà.** Đủ 4 nhà thì khách sạn đổi lại thành 4 nhà. Thiếu thì ô đó
xuống bằng số nhà ngân hàng còn (0–3), nhận 50% cho phần bỏ đi. Riêng bước này được phép làm lệch luật "bán
đều" trong nhóm. (`actions.ts sell`)

**D8. Không đấu giá nhà khi khan hiếm.** Online chỉ được xây trong lượt của mình, nên không bao giờ có hai
người cùng muốn mua căn nhà cuối cùng. Phần "đấu giá từng căn" vì vậy không làm.

**D9. Ai được làm gì, lúc nào.**
- Xây nhà: chỉ người đang tới lượt, trước khi tung hoặc sau khi đi xong.
- Bán nhà, thế chấp, chuộc, giao dịch: ai cũng được, bất cứ lúc nào, trừ lúc đang đấu giá.
- Mỗi thời điểm chỉ có một lời đề nghị giao dịch đang mở trong cả ván. Muốn trả giá lại thì từ chối rồi gửi
  đề nghị mới.

**D10. Ra tù.** Trượt đôi lần thứ 3 thì bắt buộc nộp 50 (không đủ thì vào trạng thái nợ), sau đó đi theo số vừa
tung. Thẻ "Mất lượt" khi đang ở tù tính là một lần trượt, nhưng không đẩy tới lần thứ 3 (tối đa 2), để lần trả
phạt bắt buộc vẫn xảy ra trong một lượt mình thật sự chơi.

**D11. Lễ hội và Sốt đất cộng dồn.** Một ô vừa có Lễ hội vừa có Sốt đất thì thuê ×4. Lễ hội dùng ô Bãi đậu xe,
nên không bật chung được với "hũ tiền". Lễ hội giữ tới khi có lễ hội mới (kể cả khi ô đổi chủ). Sốt đất hết
khi người chọn bắt đầu lượt kế tiếp, hoặc khi người đó phá sản.

**D12. Hũ tiền Bãi đậu xe** nhận: thuế, phạt ra tù, thẻ "Nộp/Trả", sửa nhà. Không nhận lãi 10%.

**D13. Ván ngắn** chỉ tính theo số vòng (`maxRounds`). Một vòng = mỗi người còn trong ván đi một lượt, bắt đầu
từ người đi trước. Hết vòng cuối thì người có tổng tài sản cao nhất thắng. Hoà thì người ngồi trước thắng.
"Giới hạn phút" (`timeLimit`) để server làm sau, vì thời gian thật không được nằm trong engine.

**D14. Tung đôi rồi vào tù** (ô 30 hoặc thẻ) thì mất luôn lượt tung thêm. Sau khi vào tù vẫn còn bước "quản lý
tài sản" rồi mới kết thúc lượt, nghĩa là được thế chấp, giao dịch, xây nhà trước khi bấm Kết thúc.

## Online

**D15. 2–6 người ngay từ đầu**, không chia Phase 1/2. Engine và UI đã sẵn cho 6 người, nên giới hạn 4 chỉ làm
thêm việc.

**D16. Mất kết nối.** Ghế được giữ mãi (vào lại bằng token lưu trong trình duyệt). Nếu tới lượt người vắng
mặt: server chờ tối đa đồng hồ lượt, hoặc 90 giây kể từ lúc mất kết nối (lấy mốc sớm hơn), rồi tự làm thay:
tung, kết thúc lượt, *không mua*, *bỏ đấu giá*. Đang nợ thì làm như bot (bán nhà, thế chấp, hết cách thì phá
sản). Phòng không còn người thật nào kết nối trong 30 phút thì bị xoá.

**D17. Rời phòng giữa ván không xoá ghế.** Người đó coi như mất kết nối (xem D16), quay lại bằng mã phòng là
ngồi đúng ghế cũ.

**D18. Bot** ("easy" / "normal") chỉ đọc thông tin công khai. Bot luôn từ chối giao dịch người khác đề nghị và
không tự đề nghị giao dịch (để làm sau).

**D19. Tiền công khai, thẻ rút ra công khai.** Đúng rule book. Thứ duy nhất bị giấu là seed, RNG và thứ tự bộ
bài, vì chúng làm lộ xúc xắc và thẻ sắp tới.

**D20. Chỉ lưu những ván đã bắt đầu** (`data/rooms/<MÃ>.json`, có seed + danh sách action, token chỉ lưu
SHA-256). Phòng đang ở sảnh chờ mất khi server khởi động lại.

## Giao diện

**D21. Bàn cờ tự thiết kế**, phong cách sơn mài đỏ son và vàng, không dùng tên, logo hay hình ảnh của bất kỳ
bộ cờ thương mại nào (xem lưu ý bản quyền trong rule book). Tiền hiển thị kiểu `1.500K`.

**D22. Chơi chung máy** chạy toàn bộ engine trong trình duyệt và lưu ván vào `localStorage`, để "Tiếp tục ván
đang chơi dở" được. Bấm vào một người chơi để điều khiển họ ngoài lượt (giao dịch, thế chấp).
