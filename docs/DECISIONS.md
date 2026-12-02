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

**D28. Tiền mặt theo mệnh giá Việt Nam.** ⏳ *Chờ PO xem / chơi thử.* Theo yêu cầu PO: có 5 mệnh giá 200K, 100K,
50K, 20K, 10K; vốn đầu ván là tổng một xấp tiền; chỉnh các khoản thu chi cho hợp lý.

*Đã chốt:*
- **Đơn vị:** tiền game vẫn tính bằng nghìn đồng (200 = 200K). Tờ nhỏ nhất 10K, nên **mọi khoản tiền đều chia hết
  cho 10K** và luôn trả được bằng tờ tiền. Engine kiểm tra điều này; fuzz (`fuzz/randomGame.ts`) cũng kiểm tra tiền
  mặt, hũ và nợ luôn chẵn 10K.
- **Xấp tiền đầu ván** (`data/money.ts START_BUNDLES`); `startCash` chỉ nhận đúng 3 mức này:

  | Vốn | 200K | 100K | 50K | 20K | 10K |
  | --- | --- | --- | --- | --- | --- |
  | 1.500K (mặc định) | 4 | 3 | 4 | 5 | 10 |
  | 2.000K | 6 | 4 | 4 | 5 | 10 |
  | 2.500K | 8 | 5 | 4 | 5 | 10 |

  Tự chốt: giữ mức vốn cũ (1.500 / 2.000 / 2.500) để không phá cân bằng đã đo ở D24, chỉ chia thành xấp tiền.
  Cách hiểu khác của yêu cầu là "vốn = mỗi mệnh giá 1 tờ = 380K"; không chọn vì khi đó phải chia mọi giá ~4 lần
  mà tờ nhỏ nhất vẫn là 10K, bảng thuê sẽ quá thô (nhiều ô cùng giá thuê). Nếu PO muốn cách đó thì làm lại D28.
- **Quy tắc làm tròn duy nhất:** khoản nào tính theo tỉ lệ thì **làm tròn lên 10K** (`roundMoney`): thuê x1,5 /
  x2 / x3, thuê công ty (4 × xúc xắc), thế chấp 50% giá, lãi 10% (ít nhất 10K), bán nhà 50%, ngân hàng chào mua
  50%. Làm tròn lên cho cả hai chiều để luật dễ nhớ.
- **Bảng giá sửa** (giá đất, giá nhà, thuế, lương, phạt tù giữ nguyên vì đã chẵn 10):
  - Thuê ô trống làm tròn lên 10: nâu 2/4 → 10, xanh nhạt 6/8 → 10, hồng 10/12 → 10/20, cam 14/16 → 20,
    đỏ 18/20 → 20, vàng 22/24 → 30, xanh lá 26/28 → 30, Nguyễn Huệ 35 → 40. Đê La Thành 1 nhà 10 → 20 để thuê
    1 nhà vẫn cao hơn ô trống.
  - Thuê nhà lẻ 5: 625 → 630, 875 → 880, 925 → 930, 975 → 980, 1025 → 1030, 1275 → 1280, Nguyễn Huệ 1 nhà 175 → 180.
  - Bến xe 1 bến 25 → 30 (2/3/4 bến giữ 50/100/200).
  - Thẻ: "bị cẩu" nộp 15 → 20; "logo quán nhậu" nhận 25 → 30; "nhà dột" 25/nhà → 30/nhà; "làm hẻm" 115/khách
    sạn → 120; "nhà thờ họ" (mở rộng) 25 → 30.
- **Đấu giá và giao dịch:** giá trả và tiền trong giao dịch phải là bội của 10K (`BAD_BID`, `BAD_TRADE`); nút trả
  giá gợi ý +10 / +20 / +50 / +100 / giá in / hết tiền (làm tròn xuống 10K). Bot làm tròn tiền bù khi đề nghị.
- **Đo lại bằng bot** (`fuzz/rentLength.ts`, 4 người, 30 ván mỗi mức, trước → sau):

  | Thuê | Vòng tới khi xong (trung vị) | Vòng có người phá sản đầu tiên |
  | --- | --- | --- |
  | x1 | 48 → 46 | 37 → 36 |
  | x1,5 | 38 → 39 | 28 → 29 |
  | x2 (mặc định) | 34 → 31 | 24 → 24 |
  | x3 | 29 → 28 | 19 → 19 |

  Thay đổi nhỏ (thuê ô trống tăng nhưng ít ai trả lâu), nên giữ mặc định x2 của D24.

*Nhật ký phát triển / việc còn lại để làm tiếp hoặc review:*
- [ ] PO chơi thử: thuê đất rẻ (nâu, xanh nhạt) giờ bằng nhau ở mức 10K; nếu thấy đất rẻ "lời" quá thì hạ giá
  mua hoặc tăng chênh lệch giữa các nhóm.
- [ ] Giao diện chưa hiện tiền dưới dạng từng tờ (ví tiền, trả tiền bằng tờ, thối tiền). Hiện chỉ có phần chọn vốn
  ở màn hình tạo ván ghi rõ xấp tiền. Hàm `notesFor()` đã có sẵn để làm phần này.
- [ ] Phòng online đã lưu trước bản này: phát lại vẫn chạy được nếu không có giá trả/giao dịch lẻ, nhưng số tiền
  sẽ tính lại theo bảng mới.
- [ ] RULES.md mục đối chiếu bản gốc (cuối file) vẫn ghi "khớp bản Mỹ"; các số đã đổi ở trên giờ cố ý lệch.
(`engine/src/data/money.ts`, `data/board.ts`, `data/cards.ts`, `resolve.ts land`, `actions.ts bid / validSide`,
`engine.ts getLegalActions`, `botTrade.ts`, `client OptionsEditor / TileCard / TradeDialog / GameView`)
