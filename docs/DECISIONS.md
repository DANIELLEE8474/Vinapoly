# Quyết định đã chốt

Những chỗ rule book (`docs/RULES.md`) để mở hoặc khó code, mình đã tự chọn một cách để làm tiếp. Mỗi mục ghi
**chọn gì** và **lý do**. Đổi ý thì sửa mục đó và báo, phần code tương ứng ghi ở cuối mỗi mục.

Trạng thái: ✅ PO đã duyệt · ✏️ đã sửa theo góp ý của PO · ⏳ chờ PO duyệt (mục không đánh dấu cũng là ⏳).

## Luật chơi

**D1. Ai đi trước.** ✅ *PO duyệt 01/12/2026.* Engine bốc ngẫu nhiên 1 người bằng RNG của ván, thay cho việc mọi người tung xúc xắc so
điểm. Kết quả xác suất như nhau và replay vẫn khớp. (`engine.ts createGame`)

**D2. Không đấu giá.** ✅ *PO duyệt 01/12/2026.* Từ chối mua thì ô ở lại ngân hàng, không ai được mua lúc đó; người sau
dừng ở ô đó lại được mua theo giá in. Đấu giá thành luật nhà `auction` (mặc định tắt). Khi bật, đấu giá theo
vòng tròn, không theo đồng hồ: bắt đầu từ người đang tới lượt, mỗi người lần lượt
*trả giá cao hơn* hoặc *bỏ* (bỏ là ra khỏi phiên). Còn đúng một người giữ giá cao nhất thì người đó thắng; ai
cũng bỏ thì ô vẫn của ngân hàng. Lý do: rule book gợi ý "mỗi lần trả giá đặt lại đồng hồ 10 giây". Kiểu vòng
tròn cho kết quả gần như vậy, nhưng chơi chung máy được, bot dễ làm và test xác định được. Online thì đồng hồ
lượt (mặc định 60 s) tự bấm "Bỏ" cho người hết giờ. Không ai được trả quá tiền mặt đang có. Người 0 đồng không
được mời vào đấu giá. (`resolve.ts startAuction`, `actions.ts bid/pass`)

**D3. Nợ nhiều người cùng lúc.** ✅ *PO duyệt 01/12/2026.* Thẻ "Trả mỗi người 50" là *một* khoản nợ, chủ nợ là ngân hàng, tiền chia cho
từng người. Phá sản vì thẻ này thì tài sản về **ngân hàng** (rule book: nợ thẻ = nợ ngân hàng), những người kia
không nhận gì. Thẻ "Mỗi người đưa bạn 10" tạo nợ riêng của từng người với người rút thẻ: ai không đủ tiền thì
vào trạng thái nợ, phá sản thì tài sản về người rút thẻ. (`resolve.ts drawCard`)

**D4. Trả nợ tự động.** ✅ *PO duyệt 01/12/2026.* Khi đang nợ, chỉ cần bán nhà / thế chấp / giao dịch cho tới khi đủ tiền là engine tự
trừ nợ và đi tiếp, không cần bấm "Trả nợ". Được tuyên bố phá sản bất cứ lúc nào đang nợ, kể cả khi vẫn còn gom
được tiền (bỏ cuộc là quyền của người chơi; tài sản vẫn về chủ nợ). (`resolve.ts settle`)

**D5. Phá sản khi đang có nhà.** ✅ *PO duyệt 01/12/2026.* Mọi nhà/khách sạn được bán về ngân hàng 50% trước, rồi tiền và đất mới chuyển
cho chủ nợ (đúng câu "nhà đã được bán về ngân hàng trước đó"). Phá sản với ngân hàng: đất được giải thế chấp
rồi về lại ngân hàng (chỉ đấu giá lại từng ô khi bật luật nhà `auction`). (`resolve.ts goBankrupt`)

**D6. Nhận đất đang thế chấp.** ✅ *PO duyệt 01/12/2026.* Người nhận trả ngay 10% lãi (tự động). Sau đó, tới hết lượt kế tiếp của chính
họ, chuộc chỉ tốn tiền gốc; quá hạn đó thì chuộc phải trả gốc + 10% như thường. Giao dịch chỉ được chấp nhận
nếu sau giao dịch mỗi bên còn đủ tiền trả khoản 10% này, nên giao dịch không bao giờ tạo nợ. Riêng nhận đất do
người khác phá sản: nếu không đủ tiền trả 10% thì người nhận rơi vào trạng thái nợ ngân hàng.
(`PropState.liftAtPar`)

**D7. Bán khách sạn khi ngân hàng thiếu nhà.** ✅ *PO duyệt 01/12/2026.* Đủ 4 nhà thì khách sạn đổi lại thành 4 nhà. Thiếu thì ô đó
xuống bằng số nhà ngân hàng còn (0–3), nhận 50% cho phần bỏ đi. Riêng bước này được phép làm lệch luật "bán
đều" trong nhóm. (`actions.ts sell`)

**D8. Không đấu giá nhà khi khan hiếm.** ✅ *PO duyệt 01/12/2026.* Online chỉ được xây trong lượt của mình, nên không bao giờ có hai
người cùng muốn mua căn nhà cuối cùng. Phần "đấu giá từng căn" vì vậy không làm.

**D9. Ai được làm gì, lúc nào.** ✏️ *Sửa theo PO 01/12/2026: "phải trong lượt và sau khi tung xúc xắc".*
- Xây nhà, bán nhà, thế chấp, chuộc, đề nghị giao dịch: chỉ người đang tới lượt, và chỉ sau khi đã tung
  (lúc quyết định mua ô hoặc sau khi đi xong). Trước khi tung thì chỉ được tung (hoặc nộp phạt / dùng thẻ ra tù).
- Ngoại lệ, tự chốt: người **đang nợ** được bán nhà, thế chấp, đem đất ra đấu giá, đề nghị giao dịch để gom
  tiền, kể cả khi không phải lượt mình (vd thẻ "mỗi người đưa bạn 10"). Không vậy thì họ chỉ còn cách phá sản.
- Người được mời giao dịch vẫn đồng ý / từ chối được dù không phải lượt mình.
- Mỗi thời điểm chỉ có một lời đề nghị đang mở. Hết lượt mà chưa ai trả lời thì lời đề nghị tự huỷ.
(`actions.ts manageError`, `resolve.ts startNextTurn`)

**D10. Ra tù.** ✅ *PO duyệt 01/12/2026.* Trượt đôi lần thứ 3 thì bắt buộc nộp 50 (không đủ thì vào trạng thái nợ), sau đó đi theo số vừa
tung. Thẻ "Mất lượt" khi đang ở tù tính là một lần trượt, nhưng không đẩy tới lần thứ 3 (tối đa 2), để lần trả
phạt bắt buộc vẫn xảy ra trong một lượt mình thật sự chơi.

**D11. Lễ hội và Sốt đất: TẠM TẮT.** ✏️ *PO 01/12/2026.* Ô chọn luật nhà "Lễ hội" đã bị bỏ khỏi cài đặt (server
cũng từ chối), thẻ "Sốt đất" bị rút khỏi bộ mở rộng (bộ Cơ hội mở rộng còn 21 thẻ). Code vẫn giữ để bật lại:
`FEATURES.festival` trong `engine.ts`, dòng `landFever` trong `data/cards.ts`. Ghi chú cũ, dùng khi bật lại: một
ô vừa có Lễ hội vừa có Sốt đất thì thuê ×4. Lễ hội dùng ô Bãi đậu xe,
nên không bật chung được với "hũ tiền". Lễ hội giữ tới khi có lễ hội mới (kể cả khi ô đổi chủ). Sốt đất hết
khi người chọn bắt đầu lượt kế tiếp, hoặc khi người đó phá sản.

**D12. Hũ tiền Bãi đậu xe.** ✅ *PO duyệt 01/12/2026.* Hũ nhận: thuế, phạt ra tù, thẻ "Nộp/Trả", sửa nhà. Không nhận lãi 10%.

**D13. Khi nào ván kết thúc.** ✏️ *PO 01/12/2026: "2 chế độ, last standing hoặc first bankrupt".* Tuỳ chọn
`endMode` khi tạo phòng:
- **Chỉ còn 1 người** (`lastStanding`, mặc định): chơi tới khi mọi người khác phá sản.
- **Có người phá sản đầu tiên** (`firstBankrupt`): ván dừng ngay khi có người phá sản; người có tổng tài sản cao
  nhất trong số còn lại thắng (tiền mặt + giá in đất, đất thế chấp tính 50%, + giá xây nhà).
Tự chốt thêm: vẫn giữ **ván ngắn theo số vòng** (`maxRounds`) như một giới hạn phụ bật được với cả hai chế độ.
Một vòng = mỗi người còn trong ván đi một lượt. Hoà tài sản thì người ngồi trước thắng. "Giới hạn phút" để
server làm sau, vì thời gian thật không được nằm trong engine. (`resolve.ts checkLastStanding`)

**D14. Tung đôi rồi vào tù.** ✅ *PO duyệt 01/12/2026.* Tung đôi rồi vào tù (ô 30 hoặc thẻ) thì mất luôn lượt tung thêm. Sau khi vào tù vẫn còn bước "quản lý
tài sản" rồi mới kết thúc lượt, nghĩa là được thế chấp, giao dịch, xây nhà trước khi bấm Kết thúc.

**D23. Bán đất khi đang nợ.** ✅ *PO tạm duyệt 01/12/2026.* Đang nợ mà thiếu tiền mặt, người nợ được chọn một ô
đất của mình để đem ra đấu giá. Những người còn lại trả giá theo vòng tròn (như D2), bắt đầu từ người ngồi sau
người bán; người bán không trả giá. Người thắng trả tiền cho người bán. Không ai mua thì ngân hàng chào mua với
giá **50% giá in** (`ECONOMY.bankBuyRate`); người bán chọn bán hoặc giữ lại. Chi tiết tự chốt:
- Chỉ làm được khi đang nợ. Nhà/khách sạn vẫn chỉ bán cho ngân hàng 50% giá xây; muốn bán đất thì cả nhóm màu
  phải hết nhà trước (giống điều kiện giao dịch).
- Đất đang thế chấp vẫn đem đấu giá được: người mua trả thêm 10% lãi, rồi được chuộc theo giá gốc tới hết lượt kế
  của họ (như D6). Không ai mua thì ngân hàng không chào mua, vì đã cho vay tiền thế chấp trên ô đó rồi.
- 50% giá in bằng đúng tiền thế chấp, nên với ô chưa thế chấp, bán cho ngân hàng chỉ đáng khi muốn bỏ hẳn ô đó.
  Muốn lời chào của ngân hàng hấp dẫn hơn thì tăng `bankBuyRate` (vd 0.6); không bao giờ để từ 1.0 trở lên.
- Online hết giờ ở bước ngân hàng chào mua thì server tự chọn **bán**. Bot cũng luôn bán, và chỉ đem bán ô chưa
  thế chấp (ô thế chấp đem bán mà không ai mua thì bot sẽ lặp lại mãi).
(`actions.ts sellLand / acceptBankOffer / declineBankOffer`, `resolve.ts startSale`)

**D24. Tiền thuê x2 (mặc định).** ✅ *PO tạm duyệt 01/12/2026 (yêu cầu tăng tiền thuê để ván ngắn lại, ~30 phút).*
Tuỳ chọn `rentMult` khi tạo phòng: x1 (đúng bảng), x1,5, x2, x3; **mặc định x2**. Nhân cho mọi tiền thuê: đất
(cả có nhà), bến xe, công ty; làm tròn lên. Giá đất, giá nhà, thế chấp giữ nguyên. Đo bằng bot (4 người, 20 ván,
dừng ở vòng 100, `fuzz/rentLength.ts`):

| Thuê | Vòng có người phá sản đầu tiên (trung vị) | Ván chưa xong sau 100 vòng |
| --- | --- | --- |
| x1 | 71 | 14/20 |
| x1,5 | 51 | 9/20 |
| x2 | 46 | 7/20 |
| x3 | 34 | 7/20 |

Chọn x2 vì giảm mạnh nhất so với x1 mà vẫn còn đất thở; x3 làm người đầu tiên phá sản sớm hơn nhưng không làm ván
xong nhanh hơn. Lưu ý: bot chưa biết giao dịch (D18) nên ít gom được nhóm màu, ván người thật sẽ ngắn hơn số trên.
Riêng tiền thuê chưa đủ để ván 4 người về 30 phút (~20–25 vòng): cần thêm ván ngắn theo vòng hoặc giới hạn phút.
(`helpers.ts rentBoost`, `types.ts RENT_MULTS`)

## Online

**D15. 2–6 người ngay từ đầu.** ✅ *PO duyệt 02/12/2026 (hỗ trợ cả 4, 5, 6 người).* Không chia Phase 1/2. Engine và UI đã sẵn cho 6 người, nên giới hạn 4 chỉ làm
thêm việc.

**D16. Mất kết nối.** ✏️ *Sửa theo PO 02/12/2026: "cho 120s vào lại, không vào lại được thì cho bot thay".*
Ghế được giữ, vào lại bằng token lưu trong trình duyệt. Người mất kết nối có **120 giây** để vào lại; trong lúc
đó tới lượt họ thì đồng hồ lượt vẫn chạy như thường (hết giờ thì server tự tung / kết thúc lượt / không mua).
Quá 120 giây thì **bot (mức "normal") chơi thay** ghế đó: tự đi, mua, xây, trả nợ, từ chối giao dịch, và các
người khác thấy nhãn "bot chơi thay". Tự chốt thêm: người đó vào lại bất cứ lúc nào thì lấy lại ghế ngay, bot
dừng. Phòng không còn người thật nào kết nối trong 30 phút thì bị xoá. (`hub.ts standIn / armGrace`)

**D17. Rời phòng giữa ván** ✏️ *PO 02/12/2026: y như D16.* Không xoá ghế; tính như mất kết nối: 120 giây rồi bot
chơi thay, quay lại bằng mã phòng là ngồi đúng ghế cũ.

**D18. Bot** ("easy" / "normal") ✅ *PO duyệt 02/12/2026; thêm giao dịch theo yêu cầu PO cùng ngày.* Chỉ đọc
thông tin công khai.
- **Nhận lời mời:** bot tính xem mình được gì, mất gì (đất theo giá in, đất thế chấp tính nửa giá, tiền mặt,
  trọn nhóm màu được cộng thêm 120% giá cả nhóm; giúp đối phương trọn nhóm thì trừ một nửa phần đó). Lời ít nhất
  20 (bot dễ: 60) và không tụt tiền dưới mức dự trữ thì đồng ý, không thì từ chối.
- **Tự đề nghị** (chỉ bot "normal"): mỗi lượt tối đa 1 lần, sau khi tung. Bot tìm nhóm màu mình còn thiếu mà
  phần thiếu nằm cả trong tay một người, rồi đề nghị mua bằng tiền hoặc đổi lấy ô giúp người kia trọn nhóm của
  họ, kèm tiền bù cho cân. Bot chỉ đề nghị khi theo cách tính trên cả hai bên đều có lời.
- Bot đã gửi lời mời thì chờ trả lời. Online: người được mời có thời gian bằng đồng hồ lượt (tắt thì 30 giây),
  hết giờ bot tự rút lời mời.
- Đo bằng bot (4 người, 20 ván, `fuzz/rentLength.ts`): trước khi biết giao dịch, thuê x2 thì trung vị 46 vòng mới
  có người phá sản và 7/20 ván chưa xong sau 100 vòng; giờ là 24 vòng, ván xong trung vị 35 vòng, 20/20 ván xong.
(`botTrade.ts`, `bot.ts`)

**D19. Tiền công khai, thẻ rút ra công khai.** ✅ *PO duyệt 02/12/2026.* Đúng rule book. Thứ duy nhất bị giấu là seed, RNG và thứ tự bộ
bài, vì chúng làm lộ xúc xắc và thẻ sắp tới.

**D20. Chỉ lưu những ván đã bắt đầu.** ✅ *PO duyệt 02/12/2026.* (`data/rooms/<MÃ>.json`, có seed + danh sách action, token chỉ lưu
SHA-256). Phòng đang ở sảnh chờ mất khi server khởi động lại.

## Giao diện

**D21. Bàn cờ tự thiết kế.** ✅ *PO duyệt 02/12/2026.* Phong cách sơn mài đỏ son và vàng, không dùng tên, logo hay hình ảnh của bất kỳ
bộ cờ thương mại nào (xem lưu ý bản quyền trong rule book). Tiền hiển thị kiểu `1.500K`.

**D22. Chơi chung máy.** ✅ *PO duyệt 02/12/2026.* Chạy toàn bộ engine trong trình duyệt và lưu ván vào `localStorage`, để "Tiếp tục ván
đang chơi dở" được. Bấm vào một người chơi để điều khiển họ ngoài lượt (trả lời giao dịch, gom tiền khi nợ).

## GitHub issues #1–#6 (03/12/2026)

**D25. Rút thẻ bằng tay (#5).** ⏳ *Chờ PO xem.* Dừng ở "Cơ hội" / "Khí vận" thì ván dừng ở bước mới `draw`: thẻ của
bộ bài đó ở giữa bàn sáng lên cho mọi người thấy, chỉ người đang đi bấm được để rút (action `drawCard`). Thẻ rút ra
hiện cho cả bàn và chỉ đóng bằng Esc, nút X hoặc "Đóng" (không tự đóng, bấm ra ngoài cũng không đóng). Tự chốt thêm:
- Hết giờ lượt hoặc bot chơi thay: server tự rút giùm. Bot tự rút.
- Bộ bài trống (mọi thẻ đều đang nằm trong tay người chơi dưới dạng thẻ ra tù) thì bỏ qua bước rút như trước.
- Đang ở bước rút thì không giao dịch, không kết thúc lượt được.
- Ván online đã lưu từ trước bản này không phát lại được (danh sách action cũ thiếu `drawCard`); server ghi log
  và bỏ qua phòng đó khi khởi động. Ván chơi chung máy lưu cả trạng thái nên vẫn tiếp tục được.
(`resolve.ts land`, `actions.ts drawCard`, `GameView.tsx DeckCard / CardPopup`)

**D26. Tên không trùng (#1).** ⏳ *Chờ PO xem.* Trong một phòng (và khi chơi chung máy) không ai, kể cả bot, được
trùng tên với người khác; so sánh bỏ qua hoa thường và khoảng trắng thừa ("PlayerA" = "playera"). Vào phòng
trùng tên thì bị từ chối (`NAME_TAKEN`) và phải chọn tên khác; đổi tên trùng thì giữ tên cũ. Bot tự lấy tên
"Bot n" chưa ai dùng. (`engine/src/names.ts`, `hub.ts joinRoom / hello / addBot`, `Home.tsx`)

**D27. Bố cục bàn chơi (#2, #3, #4, #6).** ⏳ *Chờ PO xem.*
- Nhật ký cả ván bị ẩn; góc dưới bên phải chỉ còn diễn biến của lượt hiện tại (từ dòng "— Lượt n —").
- Giữa bàn: tên game ở giữa, thẻ "Khí vận" bên trái, "Cơ hội" bên phải, hình chữ nhật dạng lá bài; sau này gắn
  hình bằng biến CSS `--deck-image`.
- Ô của người chơi ở khung bên phải ghi cả tên đất cạnh ô màu.
- Nút "Thoát" (cả online lẫn chơi chung máy) nằm cố định góc dưới bên trái và hỏi lại trước khi thoát. Online:
  thoát giữ ghế như D17. Chơi chung máy: thoát là xoá ván đã lưu, như trước.

## Tiền tệ (03/12/2026)

**D28. Tiền mặt theo mệnh giá Việt Nam, vốn 380K.** ⏳ *Chờ PO chơi thử.* Theo yêu cầu PO: có 5 mệnh giá 200K,
100K, 50K, 20K, 10K; **mỗi người nhận mỗi mệnh giá một tờ, tức vốn 380K**; chia lại mọi khoản thu, chi, thuê, mua
cho hợp lý với số vốn đó. (Bản đầu của D28 giữ vốn 1.500K chia thành xấp tiền; PO xác nhận ý là 380K nên làm lại.)

*Đã chốt:*
- **Đơn vị:** tiền game tính bằng nghìn đồng (200 = 200K). Tờ nhỏ nhất 10K, nên **mọi khoản tiền đều chia hết
  cho 10K** và luôn trả được bằng tờ tiền. Engine kiểm tra điều này (test "every printed and derived amount");
  fuzz (`fuzz/randomGame.ts`) kiểm tra tiền mặt, hũ và nợ luôn chẵn 10K.
- **Vốn** (`data/money.ts START_BUNDLES`): **380K = 1 tờ mỗi mệnh giá** (mặc định). Thêm mức **760K = 2 tờ mỗi
  mệnh giá** cho ván dài hơn. Phòng online và giao diện chỉ cho chọn 2 mức này; engine nhận mọi số chẵn 10K
  (test dùng 1.500K cho dễ đọc).
- **Cách chia lại:** vốn cổ điển 1.500 → 380 là chia ~4. Giá đất chia ~3,5–4 rồi làm tròn 10K, giữ thứ tự tăng
  dần giữa các nhóm. Tiền thuê ô trống ai cũng 10K (tờ nhỏ nhất, không thấp hơn được); chênh lệch giữa các nhóm
  nằm ở thuê có nhà. Giá nhà chọn theo đo đạc (dưới).
- **Tăng tiền thuê (PO, 03/12/2026: "điều chỉnh giá thuê lên cho nó hợp lý"):** bảng đầu tiên chia tiền thuê
  cổ điển cho 4, mọi ô trống đều thuê 10K nên đất đắt chưa có nhà chẳng khác đất rẻ. Bảng hiện tại: thuê có nhà
  = thuê cổ điển chia 3 (làm tròn lên 10K, mỗi bậc cao hơn bậc trước ít nhất 10K); thuê ô trống tăng dần theo
  nhóm 10 → 40K (≈ 3/4 thuê cổ điển, làm tròn lên). Bến xe 10/20/40/70 (cổ điển chia 3), công ty 2× / 4×.
- **Bảng mới** (`data/board.ts`; RULES.md có đủ bảng):

  | Nhóm | Giá đất | Thuê (trống · 1 · 2 · 3 · 4 nhà · KS) | Giá nhà |
  | --- | --- | --- | --- |
  | Nâu | 20 / 20 | 10·20·30·40·60·90 / 10·20·30·60·110·150 | 10 |
  | Xanh nhạt | 30 / 30 / 40 | 10·20·30·90·140·190 … 10·20·40·100·150·200 | 10 |
  | Hồng | 40 / 40 / 50 | 10·20·50·150·210·250 … 10·20·60·170·240·300 | 20 |
  | Cam | 50 / 50 / 60 | 20·30·70·190·250·320 … 20·30·80·200·270·340 | 20 |
  | Đỏ | 60 / 60 / 70 | 20·30·90·240·300·350 … 20·40·100·250·310·370 | 30 |
  | Vàng | 70 / 70 / 80 | 20·40·110·270·330·390 … 20·40·120·290·350·400 | 30 |
  | Xanh lá | 80 / 80 / 90 | 20·50·130·300·370·430 … 30·50·150·340·400·470 | 40 |
  | Xanh đậm | 90 / 100 | 30·60·170·370·440·500 / 40·70·200·470·570·670 | 40 |

  - Bến xe: giá 50, thuê 10 / 20 / 40 / 70 theo số bến. Công ty: giá 40, thuê 2 × xúc xắc (1 công ty) hoặc
    4 × xúc xắc (cả 2), làm tròn lên 10K.
  - Lương qua Bắt đầu **50** (luật nhà `doubleOnGo`: 100). Phạt ra tù **10**. Thuế thu nhập **50**, thuế xa xỉ **20**.
  - Thế chấp 50% giá, lãi 10%, bán nhà 50%, ngân hàng chào mua 50%: đều làm tròn lên 10K. Hệ quả: nhà giá 10K
    bán lại vẫn được 10K; lãi chuộc tối thiểu 10K.
  - Thẻ (chia ~4, tối thiểu 10K): nhận 50 / 40 / 30 / 10, trả 30 / 10, mỗi người 10, sửa nhà 10/nhà và 30/khách
    sạn, công ty gần nhất trả 4 × xúc xắc. Bộ mở rộng: nhận/mất 30, lì xì 10, trả 10. Chi tiết trong RULES.md.
- **Quy tắc làm tròn duy nhất:** khoản nào tính theo tỉ lệ thì **làm tròn lên 10K** (`roundMoney`): thuê x1,5 /
  x2 / x3, thuê công ty, thế chấp, lãi, bán nhà, ngân hàng chào mua.
- **Đấu giá và giao dịch:** giá trả và tiền trong giao dịch phải là bội của 10K (`BAD_BID`, `BAD_TRADE`); nút trả
  giá gợi ý +10 / +20 / +50 / +100 / giá in / hết tiền (làm tròn xuống 10K).
- **Bot** (`bot.ts`, `botTrade.ts`): giữ lại tiền dự phòng 10K (dễ) / 40K (thường); trả phạt ra tù khi còn trên
  100K; xây nhà khi còn dư dự phòng + 30K; chuộc đất khi dư dự phòng + 80K. Ngưỡng lời tối thiểu khi giao dịch
  10K (dễ) / 5K (thường); tiền bù làm tròn 10K (trả thì làm tròn lên, đòi thì làm tròn xuống).
- **Đo bằng bot** (`fuzz/rentLength.ts`, 4 người, 30 ván mỗi mức), vòng tới khi xong (trung vị):

  | Giá nhà | x1 | x1,5 | x2 (mặc định) | x3 |
  | --- | --- | --- | --- | --- |
  | 20 / 30 / 40 / 50 (thử trước) | – | – | 40 | – |
  | 10 / 20 / 30 / 40, thuê chia 4 (bản đầu) | 50 | 39 | 36 | 28 |
  | **10 / 20 / 30 / 40, thuê tăng (hiện tại)** | 40 | 30 | 28 | 22 |

  Người phá sản đầu tiên (bảng hiện tại): x1 27 · x1,5 21 · x2 18 · x3 15 vòng. Bản cổ điển 1.500K ở x2 là
  ~31–34 vòng; bảng hiện tại nhanh hơn một chút. Giữ mặc định x2 của D24; ván dài hơn thì chọn x1,5.

*Nhật ký phát triển / việc còn lại để làm tiếp hoặc review:*
- [x] Thuê ô trống đều 10K và công ty thuê thấp: đã tăng (xem "Tăng tiền thuê" ở trên).
- [ ] PO chơi thử bảng thuê mới; nếu ván kết thúc quá nhanh thì đổi mặc định sang x1,5.
- [x] Hiện tiền dưới dạng từng tờ (ví tiền, trả tiền bằng tờ, thối tiền): làm ở D31.
- [ ] Phòng online lưu trước bản này: `startCash` cũ (1.500 / 2.000 / 2.500) không còn hợp lệ ở server, phát lại
  với bảng giá mới sẽ cho số tiền khác. Nên xoá `data/rooms/` cũ khi cập nhật. Từ D29 phòng không còn
  người chơi thật sẽ tự đóng và chuyển sang `data/logs/`.
(`engine/src/data/money.ts`, `data/board.ts`, `data/cards.ts`, `resolve.ts`, `actions.ts bid / validSide`,
`engine.ts getLegalActions / createGame`, `bot.ts`, `botTrade.ts`, `server protocol.ts`,
`client OptionsEditor / TileCard / TradeDialog / GameView`)

## Phòng và ván đã lưu (03/12/2026)

**D29. Phòng không còn người chơi thật thì đóng, chỉ giữ log; chơi tiếp bằng phòng mới.** ⏳ *Chờ PO xem.*
Theo yêu cầu PO: "nếu không còn người chơi thật thì xoá room, chỉ lưu log, muốn chơi lại thì tạo room mới load
log là được".
- **Khi nào đóng:** ván đã bắt đầu mà không còn người thật nào kết nối. Người thật cuối cùng bấm "Thoát" → đóng
  ngay. Rớt mạng / tắt tab → chờ 120 giây (bằng thời gian giữ ghế D16) rồi mới đóng, để tải lại trang không mất
  ván. Server khởi động lại: các phòng đang lưu cũng có 120 giây để người chơi vào lại, sau đó đóng. Ván ở sảnh
  (chưa bắt đầu) vẫn bị xoá như cũ khi không còn ai, không có log.
- **Log** (`data/logs/<mã phòng>-<thời điểm>.json`, `server/src/store.ts LogStore`): cài đặt phòng, tên các ghế
  (kèm bot nếu là bot), `init` (có seed) và danh sách action. Không lưu token. File phòng ở `data/rooms/` bị xoá.
  Ván đã kết thúc cũng được lưu log nhưng không cho chơi tiếp.
- **Chơi tiếp:** màn hình chính (tab Chơi online) có mục "Chơi tiếp ván đã lưu" (10 ván mới nhất chưa kết thúc,
  lấy từ `GET /api/logs`, chỉ có tên, vòng, ngày; không lộ seed). Bấm "Chơi tiếp" → tạo phòng mới (mã mới) với
  đúng số ghế và luật cũ; chỉ đổi được giây mỗi lượt. Bạn bè vào bằng mã phòng mới như thường.
- **Xếp ghế khi bấm "Chơi tiếp":** ai có đúng tên cũ (không phân biệt hoa thường) ngồi lại ghế đó; người thật còn
  lại ngồi các ghế trống (ưu tiên ghế trước đây là người thật); ghế không ai ngồi thì bot chơi thay (giữ tên cũ
  nếu không trùng). Chủ phòng có thể bắt đầu một mình. Ván dựng lại bằng `replay()` và đi tiếp từ chỗ dừng.
- Tự chốt: log nằm trên server (không tải file lên/xuống) cho đơn giản; ai vào được server đều thấy danh sách.
  Chưa có nút xoá log: xoá file trong `data/logs/` nếu cần.
(`server/src/hub.ts closeRoom / armEmpty / startFromLog / listLogs`, `store.ts LogStore`, `main.ts /api/logs`,
`client Home / Online`, `docs/PROTOCOL.md`)

## Xây nhà (03/12/2026)

**D30. Dừng ở đất mình thì xây, mặc định bật.** ⏳ *Chờ PO chơi thử.* Theo PO: "lần này mua đất, lần sau đi đến
đất đó, có quyền xây nhà và cứ thế nâng cấp từ từ", không cần sở hữu trọn nhóm màu như luật cổ điển.
- Luật nhà `buildOnVisit` (tạo phòng có ô bật/tắt), **mặc định bật** vì PO chơi kiểu này. Tắt = luật cổ điển.
  Phòng/log lưu trước D30 không có khoá này nên chạy lại theo luật cổ điển, không đổi kết quả.
- Dừng ở ô đất (land) của mình, bằng xúc xắc hay thẻ di chuyển → được xây **1 cấp** trên đúng ô đó, trong lượt
  đó, trước lần tung tiếp theo. Tự chốt: 1 cấp mỗi lần dừng (kể cả lên khách sạn); lượt vừa mua thì chưa xây;
  bến xe / công ty không xây; ô thế chấp không xây (chuộc trước rồi xây trong cùng lần dừng thì được).
- Không xây đều, không bán đều. Thế chấp, giao dịch, bán đất trả nợ chỉ cần ô đó không có nhà (luật cổ điển đòi
  cả nhóm trống). Thuê x2 khi trọn nhóm, đất trống vẫn giữ.
- Giao diện: dừng ở đất mình thì thanh hành động hiện nút "Xây nhà thứ N ở <ô> (−giá)". Bot (mức thường) tự xây
  khi đủ tiền dự phòng.
(`engine types.ts buildOnVisit / turn.visitBuild`, `resolve.ts land`, `actions.ts roll / build / sell`,
`helpers.ts tileIsBare`, `server protocol.ts`, `client OptionsEditor / GameView / Online`, `fuzz`, test
`build on visit (D30)`)

## Ví tiền (03/12/2026)

**D31. Tiền theo từng tờ, tự chọn tờ khi chi, có tự động chi.** ⏳ *Chờ PO chơi thử.* Theo PO: vẽ tờ tiền theo
mệnh giá ở HUD, mỗi lần chi người chơi tự chọn tờ, kiểm tra thiếu / đủ / dư; có nút tự động chi trong ván.
PO chốt: **người nhận thối**; dư thì cảnh báo nhưng vẫn cho trả; tiền nhận từ ngân hàng là ít tờ nhất; tự động chi
mặc định tắt.
- **Engine:** mỗi người có ví `notes` (số tờ mỗi mệnh giá), luôn cộng lại bằng `cash` (fuzz kiểm tra sau mỗi
  bước). Mọi khoản thu/chi đi qua `gain()` (ngân hàng trả, ít tờ nhất) và `spend()` (đưa tờ, nhận thối).
  Luật nhà `chooseNotes` mặc định bật; phòng/log lưu trước D31 không có khoá này nên mọi khoản tự trả (chạy lại
  không đổi kết quả; ví được dựng lại = ít tờ nhất của số tiền).
- **Khoản người chơi tự bấm** (mua đất, xây nhà, chuộc đất, nộp phạt ra tù): action mang theo `notes`. Thiếu
  `notes` khi đang tự chọn tờ → `CHOOSE_NOTES`; tờ không có trong ví → `NOT_YOUR_NOTES`; chưa đủ →
  `NOT_ENOUGH_NOTES`.
- **Khoản bị thu** (thuê, thuế, thẻ, sửa nhà, trả mỗi người, lãi, phạt bắt buộc, tiền thắng đấu giá): ván dừng ở
  bước mới **`pay`**, chờ người nợ gửi `pay { notes }`. Nợ vượt tiền mặt vẫn đi bước `debt` như cũ; gom đủ tiền
  rồi thì sang `pay`. Tiền thắng đấu giá đất của người đang nợ được xếp lên đầu hàng nợ (người bán đang chờ khoản
  này để trả nợ).
- **Thối tiền:** người nhận lấy các tờ người trả đưa, rồi thối lại đúng phần dư bằng ít tờ nhất trong ví mình.
  Không ghép được đúng số thì ngân hàng đổi lẻ: tách 1 tờ lớn hơn số thối thành (số thối + phần còn lại), không có
  thì tách tờ nhỏ nhất xuống một bậc, lặp lại. Trả cho ngân hàng / hũ: ngân hàng thối ít tờ nhất. Trả mỗi người
  chơi: ngân hàng thu rồi trả từng người.
- **Tự động chi** (`setAutoPay`, công tắc "Tự động chi tiền" trong thẻ người chơi của mình, hoặc nút trong hộp trả
  tiền): chọn tờ đưa dư ít nhất, rồi ít tờ nhất (`autoNotes`). Bật lúc đang được hỏi trả thì trả ngay. Bot và
  server khi hết giờ lượt (`timeoutAction`) dùng đúng cách chọn này. Action hợp lệ do `getLegalActions` trả về
  luôn kèm sẵn `notes` của tự động chi; giao diện thay bằng tờ người chơi chọn.
- **Tự chốt:** tiền trong giao dịch giữa người chơi chuyển tự động (không có bước chọn tờ); thối tiền và đổi lẻ
  hiện thành dòng log ("X đưa 50K, Y thối lại 20K", "Ngân hàng đổi tiền lẻ cho Y").
- **Giao diện:** thẻ người chơi hiện tổng tiền và các tờ đang có (mệnh giá × số tờ). Hộp trả tiền: bấm tờ trong ví
  để đưa ra, bấm lại để lấy về; báo "Còn thiếu" (không cho trả), "Vừa đủ", hoặc "Dư X: sẽ được thối lại X" (vẫn cho
  trả); nút "Chọn giúp" điền sẵn lựa chọn của tự động chi. Màu tờ tiền là bảng màu riêng của game.

*Việc còn lại:*
- [x] **Hiển thị Nợ ở HUD:** làm ở D36 (khung đỏ "Đang nợ ..." trong HUD của mình).
- [ ] Giao dịch giữa người chơi chưa cho chọn tờ.
- [ ] PO chơi thử: số tờ trong ví có thể nhiều dần (tiền thối, đổi lẻ); nếu rối mắt thì cân nhắc gom tờ nhỏ.
(`engine data/money.ts Wallet / autoNotes / exactNotes`, `resolve.ts gain / spend / charge / walletOf`,
`actions.ts notesError / actionCost / pay / setAutoPay`, `engine.ts getLegalActions / waitingFor`, `bot.ts`,
`server hub.ts timeoutAction / protocol.ts`, `client game/Notes.tsx / GameView / format / OptionsEditor / Online`,
fuzz, test `paying with notes (D31)`)

## Tạo phòng gọn lại (03/12/2026)

**D32. Tạo phòng chỉ chọn tiền khởi đầu và hệ số tiền thuê.** ⏳ *Chờ PO xem.* Theo PO: "giảm thiểu các option khi
tạo phòng, những góp ý đều được tính như chế độ mặc định, chỉ cho phép chọn tiền vốn ban đầu và hệ số thuê".
- Màn hình tạo ván (chơi chung máy) và sảnh chờ online chỉ còn **Tiền khởi đầu** (380K / 760K) và **Hệ số tiền
  thuê** (x1 / x1,5 / x2 / x3). Bỏ khỏi giao diện: kết thúc ván khi, ván ngắn, và mọi luật nhà bật/tắt.
- Các luật đó cố định theo `DEFAULT_OPTIONS`: dừng ở đất mình thì xây (D30) và trả bằng từng tờ (D31) bật; hũ tiền,
  nhận gấp đôi ở Bắt đầu, đấu giá, ở tù không thu thuê, bộ thẻ mở rộng tắt; chơi tới khi còn 1 người, không giới
  hạn vòng.
- Tự chốt: sảnh online vẫn giữ **Số người** và **Giây mỗi lượt** (thiết lập phòng, không phải luật chơi). Server
  vẫn nhận các khoá luật cũ (test server dùng `maxRounds` cho ván bot ngắn; ván lưu trước đó chơi tiếp đúng luật cũ),
  chỉ là giao diện không còn chỗ chọn.
(`client screens/OptionsEditor.tsx`)

**D33. Chọn cách kết thúc ván khi tạo phòng.** ⏳ *Chờ PO xem.* Theo PO, thêm lại mục "Kết thúc ván khi" với 3 lựa chọn:
1. **Hết số vòng** (giàu nhất thắng): hiện thêm ô nhập số vòng, **ít nhất 30** (tối đa 200; gõ số ngoài khoảng thì
   tự đưa về khi rời ô). Engine: `maxRounds = N` (vẫn kết thúc sớm nếu chỉ còn 1 người).
2. **Có 1 người phá sản** (giàu nhất trong số còn lại thắng): `endMode = 'firstBankrupt'`.
3. **Chỉ còn 1 người** (mặc định): `endMode = 'lastStanding'`, không giới hạn vòng.
- Tự chốt: "ván" trong yêu cầu hiểu là **vòng** (mỗi người đi 1 lượt = 1 vòng), đúng cách engine đếm. Giới hạn 30
  chỉ ở giao diện; server vẫn nhận 1..200 (test server dùng 15 vòng).
(`client screens/OptionsEditor.tsx`)

**D34. "Chơi chung máy" thành "Chơi với máy": 1 người + các bot.** ⏳ *Chờ PO xem.* Theo PO: chơi với máy chỉ cho
1 người, còn lại đều là máy, không cần tick bot hay người; thêm máy bằng nút "+ Thêm bot" như cách cũ (bản đầu của
D34 có ô chọn số máy, PO bảo bỏ).
- Tab ở màn hình chính đổi tên thành **Chơi với máy**. Danh sách người chơi: dòng đầu là **bạn** (ô tên dùng chung
  với tab online), các dòng sau là bot (mặc định 1 bot "Bot 1", sửa tên được, ✕ để xoá, luôn còn ít nhất 1).
  Nút **+ Thêm bot** tới khi đủ 6 người. Bỏ ô tick bot và nút "+ Thêm người".
- Engine và màn chơi (`LocalGame`) không đổi: vẫn nhận danh sách ghế có cờ `bot`, nên ván chơi chung máy đang lưu
  dở (nhiều người thật) vẫn "Tiếp tục" được.
- Test e2e đổi theo (bấm "Chơi với máy", nhập tên) và biết trả tiền trong hộp chọn tờ (D31: "Chọn giúp" rồi "Trả").
(`client screens/Home.tsx`, `LocalGame.tsx`, `e2e tests/play.spec.ts`)

**D35. Không bắt nhập tên: để trống thì thành "Shark N".** ⏳ *Chờ PO xem.* Theo PO: bỏ gợi ý "VD: Tuấn", ô tên để
trống; không nhập vẫn cho vào game, tên là "Shark 1 / 2 / 3 / 4…" theo số người để trống. (Bản đầu bốc ngẫu nhiên
Shark Hưng / Bình / Phú / Linh; PO đổi sang đánh số.)
- Áp dụng cho cả tab online (tạo phòng, vào phòng, chơi tiếp ván đã lưu) và tab Chơi với máy. Nút không còn bị
  khoá khi chưa có tên.
- **Online:** client gửi tên trống; server (`hub.ts hello / createRoom / joinRoom`) đặt "Shark N" với N nhỏ nhất
  chưa ai dùng trong phòng, lúc tạo hoặc vào phòng. Kết nối lại vẫn giữ tên đó. Tên trống không còn bị
  `BAD_NAME`.
- **Chơi với máy:** chỉ có 1 người nên là "Shark 1" (hoặc số kế tiếp nếu đã có bot tên "Shark 1").
(`server hub.ts`, `client screens/Home.tsx`, `e2e tests/play.spec.ts`, test server "empty names")

## HUD người chơi (03/12/2026)

**D36. HUD riêng của mình ở góc dưới.** ⏳ *Chờ PO xem.* Theo PO: làm HUD riêng hiển thị thông tin của người chơi ở
góc dưới, đầy đủ thông tin, thẻ bài, tờ tiền đàng hoàng.
- **Vị trí:** neo ở cuối cột bên phải, tức **góc dưới bên phải** màn hình (tự chốt: góc trái sẽ che các ô hàng dưới
  của bàn cờ; nút "Thoát" vẫn ở góc dưới bên trái). Cột phải rộng 300 → 340px. Màn hình hẹp (≤ 900px): HUD dính
  ở đáy trang. Bấm vào đầu HUD để thu gọn / mở rộng.
- **Nội dung:** màu quân, tên, nhãn "lượt của bạn" / "trong tù", tổng tiền mặt; khung đỏ **Đang nợ** (tổng, từng chủ
  nợ, còn thiếu bao nhiêu); **tiền mặt** vẽ thành từng xấp theo mệnh giá (tối đa 4 tờ xếp chồng + "×số tờ") kèm
  tổng tài sản; **đất** vẽ thành thẻ (dải màu nhóm, tên, nhà / khách sạn hoặc "Thế chấp"; bấm mở thẻ ô đất);
  **thẻ đang giữ** (Ra tù miễn phí, màu theo bộ Cơ hội / Khí vận, rê chuột xem nội dung); công tắc **Tự động chi
  tiền** (chuyển từ thẻ người chơi sang đây).
- Chơi với máy: HUD theo người đang điều khiển. Người xem (không có ghế) không có HUD. Thẻ người chơi ở cột phải giữ
  nguyên để xem người khác.
(`client game/MyHud.tsx`, `GameView.tsx`, `Notes.tsx NOTE_COLORS`, `styles.css`)

## Bộ tên đất (03/12/2026)

**D37. Bộ tên danh lam thắng cảnh, tick để bật, mặc định tắt (nay mặc định bật, xem D46).** ⏳ *Chờ PO xem bảng tên.* Theo PO: thêm một bộ tên đất
là các tỉnh / thành ở Việt Nam có danh lam thắng cảnh đặc trưng, nhắc tới ai cũng biết; để sau này thêm hình.
- Luật nhà `landmarkNames` (mặc định tắt), ô tick "Tên đất theo danh lam thắng cảnh" khi tạo phòng (cả chơi với máy
  và online). Chỉ đổi chữ hiển thị: giá, nhóm màu, tiền thuê giữ nguyên; engine không đổi luật nào.
- Dữ liệu `engine/src/data/landmarks.ts`: mỗi ô đất có `place` (tên hiện trên bàn, log, HUD, giao dịch), `sight`
  (tên danh lam, hiện dưới tiêu đề thẻ ô đất) và `img` (mã ảnh, vd. `ha-long`, để sau gắn hình
  `client/public/landmarks/<img>.webp`). Bảng đầy đủ ở RULES.md.
- Tự chốt cách xếp: giữ đúng thứ tự giá; nhóm rẻ là miền núi phía Bắc (Hà Giang, Cao Bằng), lên dần theo miền Trung,
  biển và miền Nam, hai ô đắt nhất là **Sài Gòn** và **Hà Nội**. Bến xe, công ty, ô góc giữ tên cũ. Có 3 thẻ nhắc
  tên đường (tới Đồng Khởi / Hàng Bài / Cầu Giấy): bật bộ tên mới thì chữ trên thẻ đổi theo (Hà Nội / Đà Nẵng / Ninh
  Bình), hiệu ứng không đổi.
(`engine data/landmarks.ts`, `types.ts`, `server protocol.ts`, `client format.ts tileName / cardText`, `Board`,
`TileCard`, `GameView`, `MyHud`, `TradeDialog`, `lines.ts`, `OptionsEditor`, test `landmark names (D37)`)

**D38. Chỗ chờ hình cho ô, icon và quân cờ.** ⏳ *Chờ PO thêm hình.* Theo PO: làm sẵn chỗ để sau này thêm hình cho các
lô đất, icon, và đổi quân cờ thành nhân vật 3D; giờ vẫn hiện như cũ, nhưng sau này đổi cho dễ.
- **Ô và icon:** thả ảnh vào `client/src/assets/tiles/` (bộ tên đường, và mọi ô không phải đất) hoặc
  `client/src/assets/landmarks/` (ô đất ở bộ danh lam D37), tên file = mã của ô (vd. `dong-khoi.webp`,
  `ben-xe-my-dinh.png`, `co-hoi.svg`, `ha-long.webp`), build lại là hiện, không sửa code. README trong mỗi thư mục
  liệt kê đủ mã. Mã sinh từ tên ô bỏ dấu (`engine data/landmarks.ts slugify / artKey`, có test).
- Hình hiện ở: ô bàn cờ (trên tên, tối đa ~42% chiều cao ô; ô góc vừa khung), banner thẻ ô đất, thẻ đất trong HUD.
  Chưa có hình: ô đất không thêm gì, ô khác giữ icon cũ (đã gom về `client game/TileArt.tsx`).
- **Quân cờ:** tách ra `client game/Pawn.tsx` (chỉ lo vẽ; di chuyển, nhảy, đứng chung ô vẫn ở `Board.tsx`). Thả
  `client/src/assets/pawns/p1..p6.<ext>` hoặc `default.<ext>` (ảnh nền trong suốt, chân ở cạnh dưới) là thay quân
  CSS bằng hình. Nhân vật 3D thật sau này: sửa riêng `Pawn.tsx` (props `seat`, `color`, `hop`).
- Đã thử: thả tạm một ảnh `bat-dau.svg` thì build nhận và đưa vào bản build; đã xoá ảnh thử.
(`engine data/landmarks.ts`, `client game/TileArt.tsx`, `Pawn.tsx`, `Board.tsx`, `TileCard.tsx`, `MyHud.tsx`,
`styles.css`, `client/src/assets/*/README.md`)

**D40. Tên ô đất không bao giờ chạy dưới dải màu.** ⏳ *Chờ PO xem.* Theo PO: khi zoom / đổi cỡ cửa sổ, tên đất bị dải
màu che (hoặc ngược lại). (D39 "bàn cờ luôn vuông" đã làm rồi hoàn tác theo PO vì nhìn tệ.)
- Nguyên nhân: dải màu vẽ nổi (`position: absolute`) đè lên ô, chữ tránh nó bằng khoảng đệm tính bằng em; cột trái /
  phải còn chừa 40% chiều ngang cho quân cờ. Ô hẹp hoặc thấp hơn tổng các khoảng đệm đó (khi zoom, cửa sổ hẹp) thì
  phần chữ bị đẩy sang và nằm dưới dải màu.
- Sửa: dải màu thành một phần bố cục của ô (flex: hàng dưới dải ở trên, hàng trên dải ở dưới, cột trái dải bên phải,
  cột phải dải bên trái). Phần chữ chiếm chỗ còn lại và tự cắt ở mép của nó, nên ô nhỏ cỡ nào chữ cũng chỉ bị cắt bớt
  chứ không đè lên dải màu. Bố cục và cỡ chữ ở kích thước bình thường giữ như cũ.
(`client styles.css .band / .tile.kind-land / .tile-body`)

**D41. Cỡ chữ trên bàn theo kích thước ô thật.** ⏳ *Chờ PO xem.* Theo PO: chơi ở Full HD thì ô đất quá hẹp, chữ bị mất góc.
- Nguyên nhân: cỡ chữ của bàn tính theo chiều rộng cửa sổ (`0.95vw`, tối đa 14px). Full HD với scale Windows 125% chỉ
  còn ~1536×730px trong trình duyệt: mỗi hàng ô cao ~51px mà chữ vẫn ~14px, nên tên 2 dòng + giá không vừa; sau D40
  phần tràn bị cắt thay vì đè lên chỗ quân cờ.
- Sửa: cỡ chữ = min(chiều cao 1 hàng / 4,3; chiều rộng 1 cột / 7), trong khoảng 7–14px (chiều rộng lấy từ cột bàn cờ
  qua đơn vị container `cqi`). Màn lớn vẫn 14px như cũ; Full HD 125% còn ~12px. Bàn vẫn giữ hình chữ nhật đầy màn
  (không làm vuông như D39 đã hoàn tác). Màn hẹp (≤ 900px) giữ quy tắc cũ.
(`client styles.css .board / .board-wrap`)
- **Lần 2 (theo ảnh chụp của PO, bàn cao ~786px):** vẫn còn cắt chữ: chân chữ "g" ở hàng trên ("Hàng Bài", "Nghĩa")
  vì chữ sát dải màu (0,2em) và dòng khít (1,1); cột trái / phải tên gãy 2–3 dòng vì chỉ còn 60% bề ngang (40% chừa
  quân cờ), thêm icon + giá thì quá chiều cao ô (~58px). Sửa: khoảng cách chữ – dải màu 0,35–0,4em; dòng tên 1,18,
  dòng giá 1,15; icon trong ô 1,5 → 1,25em (ô góc giữ nguyên); chừa cho quân cờ: cột bên 40% → 32%, hàng trên / dưới
  2,9 → 2,6em; không ngắt giữa chữ (`break-word`); cỡ chữ = min(hàng / 4,8; cột / 7,5) (bàn 786px → ~12,7px).


## Giao diện đẹp (18/12/2026)

**D42. Bộ áo mới cho bản 2D: "đọc trên sơn mài, làm trên giấy".** ⏳ *Chờ PO xem.* Theo yêu cầu PO, lấy tinh thần
giao diện repo Catan (bàn tối, giấy da, dấu sáp, hoa văn vàng, chữ có chân) nhưng làm lại theo chất Việt, viết mới,
không chép code:
- **Nền:** mặt bàn sơn mài đỏ đen, rắc bụi vàng. Chữ trên nền tối màu kem; thẻ người chơi và diễn biến lượt là
  khung tối trong mờ.
- **Giấy dó:** bàn cờ, các bảng ở trang chủ / sảnh chờ, hộp thoại và bảng "của bạn" là tờ giấy ngà có mép ám nâu
  (CSS, không tải ảnh). Tiêu đề bảng có **con dấu đỏ** bên trái và **đường hoa văn vàng** bên phải.
- **Bàn cờ:** khung sơn mài viền vàng hai lớp, ô giấy, dải màu bóng có chỉ vàng. Giữa bàn in chìm **mặt trống
  đồng Đông Sơn** (ngôi sao, vòng răng cưa, chim bay; tự vẽ, đơn giản hoá). Chữ VINAPOLY đỏ son viền vàng.
- **Biểu tượng:** thay emoji (🚌 ⚡ $ ♦ …) bằng icon nét tự vẽ (`game/Icons.tsx`): ga = tàu hoả, bến xe = xe khách,
  điện = tia sét, nước = giọt nước, Cơ hội = dấu hỏi trong huy chương, **Khí vận = bao lì xì**, thuế = chồng xu,
  Bắt đầu = mũi tên vòng, tù = song sắt, Bãi đậu xe / Lễ hội = **đèn lồng**, Vào tù = còng tay. Ảnh thật trong
  `assets/` (D38) vẫn được ưu tiên.
- **Bộ bài:** Khí vận sơn mài xanh ngọc, Cơ hội đỏ son, viền vàng, huy chương ở giữa. Thẻ rút ra có viền cùng màu.
- **Xúc xắc** ngà trên khay gỗ lót nỉ xanh; **mặt 1 và 4 chấm đỏ** như xúc xắc châu Á.
- **Khách sạn** mái cong kiểu đình. **Giấy chứng nhận** (thẻ ô đất) có dòng "GIẤY CHỨNG NHẬN" trên đầu.
- **Nút** bo tròn; nút chính sơn mài đỏ viền vàng.
- **Chữ:** EB Garamond (có đủ dấu tiếng Việt) cho mọi câu chữ; Cinzel (chỉ có chữ hoa và số, không có dấu) chỉ
  cho logo, số tiền, mã phòng. Font lấy từ repo Catan của PO, giấy phép OFL, file kèm `public/assets/fonts/*-OFL.txt`.
- **Một giao diện cho mọi máy:** bỏ chế độ tối riêng (giấy không đổi màu ban đêm, như bàn cờ thật).
- Cỡ chữ và icon trong ô giữ theo D41 (đã kiểm ở 1536×730: không ô nào tràn chữ). Điện thoại: chữ VINAPOLY và
  thẻ bộ bài nhỏ lại, nút "Thoát" nằm cuối trang thay vì nổi đè lên ô.
- **Sau đó (PO, 18/12):** thêm nút chuyển **2D / 3D** như Catan; bản 2D này là nền cho bản 3D.

**D43. Bàn cờ 2D / 3D.** ⏳ *Chờ PO xem.* Theo yêu cầu PO (18/12), giống repo Catan: nút **2D | 3D** ở đầu cột bên
phải (điện thoại: ngay trên bàn cờ), cạnh đó là nút **Xoay bàn** (mỗi lần 90°) khi đang ở 3D. Lựa chọn và góc xoay
được nhớ trên máy (`localStorage` `vinapoly.view`). Mặc định vẫn là 2D.
- **Cách làm:** máy dựng không tải được thư viện 3D (three.js), và cũng không cần: bàn 3D chính là bàn 2D được
  nghiêng ra xa (50°, điện thoại 36°) và xoay bằng CSS 3D trong phối cảnh. Ô đất vẫn là nút thật, bấm đúng ô dù bàn
  nghiêng hay xoay (đã thử).
- **Quân cờ đứng thẳng** trên bàn và luôn quay mặt về người xem dù bàn xoay; bóng nằm trên mặt bàn. **Bàn có độ dày**
  (bốn cạnh sơn mài). **Xúc xắc là khối lập phương** ngà lăn rồi dừng đúng mặt đã tung (1 và 4 chấm đỏ).
- **Bảng điều khiển nổi phẳng** (lượt của ai, xúc xắc, gợi ý, các nút, giao dịch) đặt trên giữa bàn, không nghiêng
  theo bàn, để dễ đọc và dễ bấm. Hai bộ bài và chữ VINAPOLY vẫn nằm trên mặt bàn; bấm bộ bài để rút như 2D.
- Nhà trong ô vẫn nằm trên mặt ô (ô cắt phần tràn, D40), chỉ vẽ cao hơn chút cho dễ nhìn khi nghiêng.
- Điện thoại dọc chữ trên ô nhỏ hơn 2D; vẫn nên chơi 2D trên điện thoại, 3D để ngắm.
(`client game/view3d.ts`, `Board.tsx` stage / slab / float, `GameView.tsx` ViewSwitch / Dice3D, `styles.css` "3D board")

**D44. Mô hình 3D trên bàn cờ, làm từng cái một.** ⏳ *Chờ PO xem.* PO (18/12): làm mô hình 3D cho các ô (nhà tù,
bãi đậu xe, vào tù...), từng cái một.
- **Cách làm:** không có Blender / three.js / Tripo trên máy dựng, nên mô hình dựng bằng CSS 3D: mỗi bức tường, mái,
  cột là một mặt phẳng đặt trong không gian (`game/models/kit.tsx`: `Box`, `GableRoof`, `PyramidRoof`, `Ground`,
  `Face`). Mô hình nằm chung không gian 3D với quân cờ nên xoay, nghiêng theo bàn và nhìn được từ mọi phía. Đơn vị
  là em theo cỡ chữ bàn cờ, nên mô hình to nhỏ theo ô trên mọi màn hình. Chỉ hiện ở bàn 3D; bàn 2D giữ icon.
- **Danh sách** ô có mô hình: `game/models/index.tsx` `TILE_MODELS` (ô nào, xoay bao nhiêu độ, lệch khỏi tâm ô, chỗ
  quân cờ đứng). Ô có mô hình ẩn icon và đưa tên ô ra một góc.
- **Mô hình 1: Nhà tù / Thăm tù** (`models/Jail.tsx`). PO (18/12): **nhà tù chiếm trọn ô**, sân ghi chữ **NHÀ TÙ**
  là đủ hiểu (bỏ tên ô và icon trên ô ở bàn 3D). Khu trại tường vàng kiểu Hỏa Lò (tự vẽ, đơn giản): tường bao chạy
  sát mép ô, có gờ tối; dãy buồng giam hai hàng cửa sổ song sắt, mái ngói đỏ, nằm dọc mép ngoài bàn; chòi canh bằng
  đá có đèn ở góc ngoài; cổng hai trụ, mái ngói nhỏ, hai cánh cổng sắt mở vào sân, quay về phía hàng ô quân cờ đi tới.
  Chữ NHÀ TÙ sơn trắng trên nền đất của sân, đọc xuôi từ mép dưới bàn. **Người bị giam đứng trong sân; người ghé thăm
  đứng dưới cổng, xếp hàng dọc theo cổng.**
- Mô hình dựng trên ô như một hình vuông 10 x 10 đơn vị (1 đơn vị = 1/10 cạnh ô); bàn cờ đo cỡ ô thật nên mô hình
  vừa khít ô trên mọi màn hình.
- Tiếp theo (chờ PO chọn): Bãi đậu xe / Lễ hội, Vào tù, rồi các ô khác.
- **Bãi đậu xe** (`models/Parking.tsx`, PO 2026-12-18): cũng phủ cả ô góc. Sân nhựa có vạch, chữ "BÃI ĐẬU XE"
  và "MIỄN PHÍ" (vàng) trên sân luôn đứng thẳng, hai ô tô (đỏ, trắng; có cản, kính hông, mui), dãy bốn xe tay
  ga đỗ xiên, chòi gác có thanh chắn ở lối vào, biển P xanh cạnh chòi, một cây bóng mát ở góc. Quân đứng giữa sân. Không có chế độ "Lễ hội" (PO: bỏ; engine vốn đã khoá `festival = false`).

**D45. Ô cờ 3D kiểu bàn in (theo ảnh tham khảo của PO).** ⏳ *Chờ PO xem.* PO (18/12) gửi ảnh một bàn 3D khác làm tham
khảo: làm các ô trước, **chưa làm giữa bàn** (nặng). Chỉ đổi bàn 3D; bàn 2D giữ nguyên như D42.
- **Ô nổi khối:** cả vòng ô nâng lên thành một vành dày (`--lift`), tường sơn mài viền chỉ vàng quanh mép ngoài và
  quanh lòng giữa bàn; giữa bàn thấp như lòng chảo; khe giữa các ô lộ màu sơn mài. Quân cờ và mô hình đứng trên vành.
- **Đầu ô in giá** ("40K", ở giữa dải), dải đầu luôn ở mép trên của ô, cả ở hai cột bên. (Bản đầu có cả số ô
  "#12"; PO 18/12 bỏ: vô dụng và chen lấn.) Ô không phải đất cũng có
  dải riêng: bến xe xanh đá, công ty xanh nước, thuế vàng đồng, Cơ hội đỏ son, Khí vận xanh ngọc (ghi chữ "CƠ HỘI" /
  "KHÍ VẬN", thân ô là huy chương to). Nhóm vàng chữ tối cho dễ đọc.
- **Tên ô đậm, to hơn**; giá chuyển lên dải đầu. Hai cột bên: icon bến xe / công ty / thuế lên dải đầu (bên trái, giá bên phải), tên dồn về
  phía trong, dấu chủ đất và quân cờ ở phía ngoài. Hàng trên: quân cờ đứng ở đầu gần người xem của ô.
- **Chữ luôn đứng thẳng khi xoay bàn** (PO 18/12: "xoay ngang qua thì mấy ô đất có đổi không"): bàn xoay nhưng mặt
  từng ô (dải đầu, tên, dấu chủ đất) xoay ngược lại, nên luôn đọc xuôi từ phía người xem. Ô nào trên màn hình thành
  ô dọc thì xếp kiểu ô dọc, thành ô ngang thì kiểu ô ngang (tên bên phải, quân cờ bên trái); quân cờ đổi chỗ đứng
  theo hướng màn hình. Giữa bàn (hai bộ bài, chữ VINAPOLY) và chữ NHÀ TÙ trong sân cũng đứng thẳng. Bàn 2D không đổi.
- Chưa làm: giữa bàn kiểu thành phố của ảnh tham khảo (nặng, PO dặn để sau), mô hình cho các ô góc còn lại.

**D46. Tên đất theo danh lam thắng cảnh là mặc định.** Theo PO (2026-12-18): bộ tên D37 bật sẵn khi tạo phòng (cả chơi
với máy và online); bỏ tick "Tên đất theo danh lam thắng cảnh" thì quay về tên đường. Phòng và ván lưu từ trước giữ bộ
tên đã chọn lúc tạo (phòng trước D37 không có khoá này, vẫn là tên đường).
(`engine types.ts DEFAULT_OPTIONS`, `client OptionsEditor`, `format.ts`, test `landmark names (D37)`)

**D47. Ô góc "Bãi đậu xe miễn phí" đổi tên thành "Bò sữa Long Thành".** Theo PO (2026-12-18). Luật không đổi: vẫn là
ô nghỉ chân (hũ tiền nếu bật luật nhà). Đổi theo: tên ô (cả bộ tên đường lẫn bộ danh lam), icon góc (chai sữa thay đèn
lồng), chữ trên thẻ ô, dòng log ăn hũ, mã ảnh `bo-sua-long-thanh`, RULES.md.
- Mô hình 3D làm lại thành trạm dừng chân bò sữa (`models/BoSua.tsx`, thay bãi đậu xe): quầy sữa ở cuối ô với mái hiên
  sọc xanh trắng, kệ chai sữa, két sữa; bảng hiệu xanh thật to trên mái (rộng gần hết ô, PO: to cho dễ đọc; "BÒ SỮA" nhỏ ở trên, "LONG THÀNH" to màu vàng ở dưới), đọc được cả hai mặt; tượng
  bò sữa lang trắng đen trên bệ giữa sân; một xe khách dọc bên trái, một ô tô, hai xe tay ga. Không dùng logo của quán
  thật nào. Quân đứng trước quầy.
- Thẻ đưa người chơi tới đó, theo ví dụ của PO: Khí vận 3 trước là "Ăn ốc vỉa hè, đau bụng cả đêm. Trả 10." nay là
  **"Ăn ốc vỉa hè, Tào Tháo dí! Ghé Bò sữa Long Thành trả nghiệp; qua Bắt đầu nhận 50."** (`moveTo(20)`). Tự chốt: sửa
  thẻ này vì nó vốn đã là chuyện đau bụng; bộ thẻ không còn thẻ nào khác đi tới ô 20. Mất một thẻ trả 10, được một thẻ
  di chuyển (đi từ ô Khí vận 2 / 17 / 33 thì qua Bắt đầu chỉ khi đi từ ô 33).
(`engine data/board.ts`, `data/cards.ts`, `client Icons.tsx`, `TileCard.tsx`, `format.ts`, `models/BoSua.tsx`)

**D48. Mô hình 3D làm bằng Sculta, vẽ bằng three.js.** ⏳ *Chờ PO xem.* Theo PO (2026-12-18): dùng Sculta
(github.com/wrong-nebula/sculta) để làm mô hình 3D; PO chọn thêm three.js để hiện file `.glb` của nó.
- Bàn 3D vẫn là CSS (D43). Mô hình Sculta là file `.glb` trong `client/public/assets/models/`, script nguồn ở
  `tools/sculta/*.sculta` (cách build ở `tools/sculta/README.md`). Sculta chỉ là công cụ (GPL), không đưa vào game.
- `GlbLayer` (tải lười, chỉ khi bật 3D): một canvas three.js phủ lên sân khấu bàn cờ, camera chép đúng perspective
  CSS của sân khấu; mỗi mô hình đặt theo một mốc rỗng (`Glb` trong `models/kit.tsx`) nằm trong cảnh CSS, nên nghiêng,
  xoay và nhấc theo bàn y như các khối CSS. Không có WebGL thì chỉ thiếu phần mô hình Sculta.
- Tự chốt: canvas vẽ đè lên DOM của bàn (cả quân cờ), không nhận click. Mô hình đầu tiên: tượng bò sữa ở ô Bò sữa
  Long Thành (thay con bò CSS). Gói: `three` và `@types/three` 0.169.0 (cùng bản với khay xúc xắc D50).
(`client models/GlbLayer.tsx`, `kit.tsx Glb`, `Board.tsx`, `models/BoSua.tsx`, `tools/sculta/`)

**D49. Mô hình 3D ô Vào tù: đồn công an phường.** ⏳ *Chờ PO xem.* Theo PO (2026-12-18): làm anh công an áo xanh
hoặc đồn công an phường; tự chốt làm cả hai (`models/CongAn.tsx`), phủ trọn ô góc.
- Sân lát gạch, đồn sơn vàng mái ngói đỏ, bảng hiệu đỏ chữ vàng "CÔNG AN PHƯỜNG" ngang mặt tiền, hai trụ cổng, cột cờ
  đỏ sao vàng; chữ "VÀO TÙ" trên sân luôn đứng thẳng như ô Nhà tù. Mặt tiền quay về hàng ô quân đi tới (xoay 90°).
- Anh công an là mô hình Sculta (`tools/sculta/congan.sculta` → `congan.glb`, D48): đồng phục xanh lá, mũ kê-pi
  viền đỏ, cầu vai đỏ, giơ tay "dừng lại". Đứng ở cổng, xa toà nhà, vì lớp WebGL vẽ đè lên khối CSS.

**D50. Xúc xắc 3D (16/12/2026; nhánh khác đặt số D42, trùng với D42 Giao diện nên đổi thành D50 khi gộp).** ✅ Đã làm. (Trên `dev` mới chỉ có phần xúc xắc; phần còn lại của D42 bên nhánh đó —
gợi ý dưới xúc xắc, toast sự kiện, âm thanh, hình ô, font, luật chơi — nằm ở nhánh `feat/p0-shared-art`.)
- Theo cơ chế của Catan, tự viết mới, không chép code: `client/src/game/Dice3D.tsx` + `dice3d/physics.ts` (mô phỏng
  rắn nhỏ: khối hộp bo góc, va chạm sàn/thành/hai con, ma sát, ngủ) + `dice3d/view.ts` (three.js: khay sơn mài – nỉ
  đỏ – viền vàng, xúc xắc ngà chấm đỏ; một canvas WebGL giữ suốt ván, three.js tải lười thành chunk riêng).
- Server vẫn quyết định kết quả: mặt đã đổ được xoay về đúng phía trên trong ~0,34 s cuối; animation không bao giờ
  quyết định số. Bàn chờ xúc xắc (cùng quân cờ) dừng rồi mới hiện lời nhắc / nút, tránh lộ kết quả sớm. Tổng điểm
  hiện trong huy hiệu góc khay (7 tô đỏ, đôi tô vàng).
- Fallback 2D (`.dice` cũ) khi `prefers-reduced-motion`, không có WebGL, hoặc `?dice=2d`. Cột giữa phần trên tâm
  bàn rộng hơn (1,7fr → 2,15fr) để khay vừa giữa hai bộ thẻ.
- Test: `client/test/physics.test.ts` (đúng mặt trên, nằm phẳng trong khay, tất định); `pnpm test` chạy cả client.
(`client GameView.tsx, Dice3D.tsx, dice3d/*, styles.css, package.json (three 0.169.0), test/physics.test.ts`)
- Khi gộp với D43: xúc xắc khối CSS cũ của bàn 3D bỏ đi; bàn 3D dùng cùng khay xúc xắc này trong bảng điều khiển nổi.

**D51. Mô hình 3D ô Bắt đầu: cổng chào trên vạch xuất phát.** ⏳ *Chờ PO xem.* Theo PO (20/12/2026: "cải thiện 3D"):
góc cuối cùng còn phẳng nay có mô hình (`models/BatDau.tsx`), phủ trọn ô góc. Tự chốt:
- Sân lát gạch đỏ; cổng chào hai trụ đỏ viền vàng, băng rôn đỏ chữ vàng "BẮT ĐẦU" (hai mặt), chậu hoa dưới chân trụ;
  vạch xuất phát ca-rô dưới cổng; cột mốc **Km 0** (trụ trắng, chóp đỏ) phía sau; chữ "+50K" (lương qua Bắt đầu,
  `ECONOMY.salary`) sơn trên sân; mũi tên trắng chỉ chiều đi (gắn với bàn, không xoay).
- Ô góc vuông nên cụm cổng (cổng, vạch, Km 0, chữ) xoay ngược theo bàn như chữ trên ô: cổng luôn quay mặt về người
  xem, băng rôn đọc được ở cả bốn hướng xoay; quân đứng trước cổng theo hướng màn hình (`upright` trong `TILE_MODELS`).
  Không có mái trên băng rôn: nhìn từ trên xuống, mái che mất chữ.
(`client models/BatDau.tsx`, `models/index.tsx`, `Board.tsx`, `styles.css`)

**D52. Nhà và khách sạn 3D thật trên bàn 3D.** ⏳ *Chờ PO xem.* Trước đây bàn 3D chỉ kéo cao hình nhà 2D. Nay
(`models/Houses.tsx`) mỗi nhà là một khối CSS 3D (tường màu chủ đất, mái sẫm, cửa, cửa sổ sáng), khách sạn là dãy dài
hai hàng cửa sổ, mái ngói đỏ, biển vàng. Đứng trên dải đầu ô (dải luôn ở phía trên ô theo màn hình, D45), quay mặt về
người xem ở mọi hướng xoay; mọc lên từ dải khi vừa xây (`.m-built`, tắt khi giảm chuyển động). Bàn 2D không đổi.
Board đo kích thước ô dọc / ô ngang và dải đầu (`useModelUnit`) để đặt nhà đúng chỗ trên mọi màn hình.
(`client models/Houses.tsx`, `Board.tsx`, `styles.css`)

**D53. Bộ nhà mua được: lấy mô hình từ repo Katan, thử bộ Phố Hội.** ⏳ *Chờ PO xem.* Theo PO (20/12/2026: "trong repo
Catan có các bộ nhà settlement và metro, lấy các mẫu 3D đó... kiểu như mua mô hình của người chơi, cứ lấy 1 set mẫu
làm thử"):
- Chỉ lấy file mô hình (`.glb`), không chép code: `hoian-settlement.glb` = nhà, `hoian-capital.glb` ("metro": cầu
  Nhật Bản trên hồ sen) = khách sạn, trong `client/public/assets/models/`. Bộ Phố Hội vì hợp chủ đề Việt.
- `game/pieceSets.ts` `PIECE_SETS` là danh mục bộ nhà (mỗi bộ: mô hình nhà, khách sạn, tỉ lệ, hướng). Vật liệu
  `player...` của bộ (cửa, đèn lồng) nhận màu chủ đất; khách sạn giữ một cờ (vàng) trong ba cờ của capital.
  `GlbLayer` nay giải nén meshopt (file Katan nén sẵn), tô màu theo từng mô hình (`Glb tint`), ẩn phần (`hide`) và
  tính cả thuộc tính `scale` (nhà mọc lên).
- Tự chốt cho bản thử: chưa có cửa hàng / tài khoản, nên chọn bộ ngay trên bàn 3D bằng nút "Nhà: Cơ bản / Phố Hội"
  (lưu trên máy, `vinapoly.pieces`), áp cho mọi chủ đất. Khi có cửa hàng thì mỗi người chơi mang bộ mình đã mua.
- Lưu ý: lớp WebGL luôn vẽ đè lên DOM, nên nhà của bộ có thể che một phần quân cờ / ô góc đứng ngay sau nó.
(`client game/pieceSets.ts`, `models/Houses.tsx`, `models/GlbLayer.tsx`, `models/kit.tsx`, `GameView.tsx`)

**D54. Bố cục bàn 3D theo bàn Katan; nhà to hơn.** Theo PO (20/12/2026: "mấy căn nhà có vẻ quá nhỏ, khó nhìn, có thể
do bố cục thông tin người chơi; xem repo Catan rồi làm theo"). Bàn Katan chiếm trọn màn hình, thông tin nổi gọn trên
mép bàn. Tự chốt, chỉ cho bàn 3D (bàn 2D giữ nguyên):
- Thẻ người chơi thành **dải huy hiệu gọn** (chấm màu, tên, tag, tiền; nhãn ĐANG ĐI) nổi trên mép xa của bàn; đất của
  từng người xem ở ví của mình / thẻ ô. Cột phải hẹp lại (340 → 300px), chỉ còn nút xem, ngân hàng, diễn biến lượt và ví.
  Điện thoại: dải cuộn ngang trên bàn.
- Bàn to hơn (~15%): sân khấu cao gần trọn màn hình, phối cảnh dịu hơn (1700 → 2400px) nên mép gần phóng ít hơn và
  bàn dùng được 86% bề ngang cột (trước 80%) mà không tràn.
- Nhà / khách sạn tự thân to hơn: nhà cao 0,95 (trước 0,7), mái cao hơn, rộng 0,95; khách sạn 4,1 × 1,3 × 1,75; ô
  ngang (gấp đôi chỗ dọc dải) vẽ nhà to thêm 1,3 lần (`WIDE_GROW`). Bộ Phố Hội to theo (khách sạn 4,3 → 4,9).
(`client GameView.tsx` `playerCards` / `.pstrip`, `styles.css`, `models/Houses.tsx`, `models/kit.tsx Group scale`, `pieceSets.ts`)

**D55. Bàn 3D chiếm trọn màn hình, phóng to / kéo bàn (theo bàn Katan).** Theo PO (20/12/2026: "vẫn còn nhỏ, với lại
tại sao bàn cờ lại lệch trái trên PC"; "cứ làm theo Catan repo"). Bàn lệch vì được canh giữa trong phần bên trái cột phải.
Nay trên máy tính, ở bàn 3D (bàn 2D và điện thoại giữ bố cục cũ):
- Bàn canh giữa cả cửa sổ, nằm trong vùng trống giữa các lề HUD (như các `--inset-*` của Katan); mọi thứ khác nổi trên
  lề: dải người chơi ở trên (D54), nút xem / bộ nhà / ngân hàng góc trên phải, **ví của mình thành thanh ngang ở chân
  màn hình** (tiền và đất xếp một hàng, như bài trên tay ở Katan), diễn biến lượt góc dưới trái, nút phóng ở mép phải.
  Bảng xúc xắc / nút nằm giữa lòng bàn.
- **Phóng to / kéo bàn** (`game/zoom3d.ts`): cuộn chuột hoặc nút + / − (1x đến 2,6x), kéo bàn bằng chuột (nút nào cũng
  được) hoặc ngón tay để di chuyển, nút ⟲ về cỡ ban đầu. Kéo quá 6px thì không tính là bấm ô. Áp bằng `--zoom` /
  `--pan-x` / `--pan-y` trong transform của `.board`, nên ô vẫn là nút bấm thật và lớp WebGL đi theo. Ở 2,6x một căn nhà
  to gần bằng quân cờ.
(`client game/zoom3d.ts`, `Board.tsx`, `styles.css`)

**D56. Bàn 3D hình chữ nhật: ô hai bên sâu hơn.** Theo PO (20/12/2026: "khi có khách sạn, những ô đất phía trái và phải
bị đè tên đất, làm cho đẹp hơn; cũng không cần giữa bàn phải là hình vuông"). Hai cột ô nhìn ngang trên màn hình bị
bàn nghiêng ép thấp còn ~⅔, nên nhà / khách sạn đứng trên dải màu lấn xuống tên ô. Tự chốt:
- Trên bàn 3D, các ô của trục chạy lên màn hình sâu hơn **1,3 lần** (`STRETCH` trong `Board.tsx`); bàn và phần giữa
  thành hình chữ nhật, bốn ô góc vẫn vuông (mô hình góc giữ nguyên). Xoay 90° thì đổi trục kéo dài (`boardTracks`), bề
  rộng / chiều cao bàn chuyển mượt cùng lúc xoay. Quân, mô hình, nhà tính chỗ theo lưới đó; phần giữa bàn xếp theo
  hình trên màn hình (`.board.q-odd`).
- Nhà trên ô ngang chỉ to thêm 1,15 lần (trước 1,3) để không sâu quá dải màu. Bàn 2D vẫn vuông như cũ.
- Cỡ bàn tính lại theo chiều sâu mới, để mép gần nằm trên thanh ví (máy tính) và nút phóng nằm dưới bàn (điện thoại).
(`client Board.tsx`, `styles.css`, `models/Houses.tsx`)

## D57 - Đường viền cho quân cờ, nhà nằm trong ô đất (PO 2026-12-20)
- Bàn 3D có thêm một đường đi (`.lane`, rộng `--lane`) chạy quanh mép ngoài bàn, có vạch vàng đứt ở giữa. Quân cờ đứng
  trên đường này, cạnh ô của mình, không đứng trong ô nữa. Ở ô góc, quân đứng ở cạnh ngoài gần người xem hơn. Nhiều quân
  xếp hàng dọc theo đường, tối đa 4 quân một hàng. Riêng quân đang ở tù vẫn đứng trong sân nhà tù.
- Ô đã có chủ: dải màu ở đầu ô hiện tên đất thay cho giá, phần thân ô để trống cho nhà. Nhà xếp 2 x 2 trên ô đứng,
  thành một hàng trên ô ngang; khách sạn rộng gần bằng ô. Cỡ nhà tính theo chỗ trống của thân ô.
- Bàn 2D giữ nguyên như cũ.
(`client Board.tsx`, `styles.css`, `models/Houses.tsx`)

## D58 - Ô Bắt đầu chỉ còn ô caro (PO 2026-12-20)
- Bỏ cổng chào, cột Km 0, chậu hoa, mũi tên và chữ "+50K". Ô Bắt đầu trên bàn 3D giờ là một ô caro đen trắng phủ kín cả ô (8 x 8, vẽ thẳng lên ô `.corner-go`), ở giữa
  có tấm biển nền đen viền trắng, chữ "BẮT ĐẦU" màu trắng (PO đổi từ biển đỏ chữ vàng). Tấm biển luôn quay về phía người xem nên đọc được ở mọi góc xoay.
(`client models/BatDau.tsx`, `styles.css`)

## D59 - Chữ trên bàn 3D nét và rõ hơn (PO 2026-12-20)
- Nguyên nhân mờ: trình duyệt vẽ bàn 3D ở đúng cỡ bố cục rồi mới nghiêng / chiếu phối cảnh, nên chữ nhỏ bị nhòe.
  Trên máy tính bàn được bố cục to gấp `--ss` = 2 lần (chữ, ô, mô hình, các nét px qua `--px`) rồi thu lại trong
  transform (`scale3d`, thu cả trục z để phối cảnh không đổi), nên được vẽ mịn gấp đôi. Điện thoại giữ 1 (màn hình đã
  có mật độ điểm ảnh cao).
- Chữ to và đậm hơn: giá / nhãn trên dải màu, tên đất trong ô; ô nằm ngang để tên ở giữa (quân không còn đứng trong ô).
- Dải màu nhạt (xanh nhạt, vàng, cam) dùng chữ màu mực tối thay cho chữ trắng (trước trông bạc màu).
- Tên đất trên dải của ô đã có chủ tự co theo độ dài để nằm trên một dòng (`--n` số chữ, ô là size container).
- Khách sạn đứng lùi về phía người xem một chút và bộ Phố Hội bỏ cờ trên khách sạn, để không che tên ô.
(`client styles.css`, `Board.tsx`, `models/Houses.tsx`, `pieceSets.ts`)

## D60 - Con giáp làm nhân vật (PO 2026-12-20)
- Mỗi người chơi chọn một con giáp trước khi vào trận: Tý, Sửu, Dần, Mẹo, Thìn, Tỵ, Ngọ, vẽ như người đứng hai chân
  (kiểu mô hình đồ chơi, mặc áo kiểu Việt). Chọn ở trang đầu (chơi với máy) hoặc trong phòng chờ (online, gửi lên máy chủ
  `setCharacter`, chỉ trước khi bắt đầu); trình duyệt nhớ lựa chọn (`vinapoly.character`). Được trùng con với người khác
  (đế quân cờ mang màu người chơi để phân biệt); bot và người chưa chọn được gán con chưa ai dùng.
- Con giáp hiện làm avatar (thẻ người chơi, khung của mình, phòng chờ) và làm quân cờ (hình cả người đứng trên đế màu).
  Chỉ là trang trí: luật không đọc tới.
- Ảnh làm miễn phí: FLUX.1-schnell vẽ ảnh mẫu, rembg tách nền (`tools/pawns`). Đủ 7 con từ 21/12 (Tỵ, Ngọ, Dần vẽ
  sau khi lượt GPU miễn phí hồi; hổ phải mô tả là "linh vật Tết" mới qua bộ lọc của FLUX). `CHARACTERS_READY` liệt kê con đã có ảnh. Mô hình 3D (Hunyuan3D-2, miễn phí theo lượt GPU mỗi ngày) làm sau.
(`engine characters.ts`, `server hub.ts`, `client game/characters.tsx`, `Home.tsx`, `Online.tsx`, `Pawn.tsx`)
