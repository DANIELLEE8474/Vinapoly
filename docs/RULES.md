# Cờ Tỷ Phú — Rule Book & Game Spec (bản Việt Nam)

Nov 30, 2026 · @DANIEL

## Tổng quan

Không có rule book "Monopoly Việt Nam" chính thức nào của Hasbro để tải về: các bộ Cờ tỷ phú bán ở VN là bản Việt hoá (thường là tên đường Hà Nội/TP.HCM), dùng gần như nguyên luật Monopoly cổ điển. Vì vậy doc này = **luật Monopoly cổ điển (Hasbro) + bàn cờ và thẻ Việt hoá + các luật nhà phổ biến ở VN**, viết sẵn để code.

- Bàn cờ VN phổ biến: 40 ô, gồm 28 ô đất/tài sản, 3 ô Cơ hội, 3 ô Khí vận, 2 ô Thuế và 4 ô góc ([FPT Shop](https://fptshop.com.vn/tin-tuc/danh-gia/cach-choi-co-ty-phu-172607), [Hoàng Hà Mobile](https://hoanghamobile.com/tin-tuc/monopoly/)).
- Bản giấy tiếng Việt hay gặp: 22 ô đường phố Hà Nội + 4 bến giao thông (Ga Hà Nội, Bến xe Mỹ Đình, Gia Lâm, Phía Nam) + Công ty Điện lực / Thủy lực ([Shop Trẻ Thơ](https://shoptretho.com.vn/tin-tuc/gioi-thieu-bo-co-ty-phu-thong-minh-phien-ban-tieng-viet), [Tuticare](https://www.tuticare.com/bo-co-ty-phu-227-item9278.html)).
- Bản online kiểu ZingPlay thêm ô góc "Lễ hội" (nhân đôi giá thuê) — để ở mục Luật nhà, mặc định tắt.

**Phạm vi:** Phase 1 = 2–4 người, Phase 2 = 2–6 người. Luật dưới đây đúng cho cả hai; chỗ nào khác nhau theo số người đã ghi rõ.

**Đơn vị tiền:** nghìn đồng, hiển thị dạng `1.500K`. Có 5 mệnh giá: **200K, 100K, 50K, 20K, 10K** (DECISIONS D28). Tờ nhỏ nhất là 10K nên **mọi khoản tiền trong game đều chia hết cho 10K**: giá, tiền thuê, thuế, phạt, thẻ, thế chấp, lãi, đấu giá, giao dịch. Khoản nào tính theo tỉ lệ (thuê x1,5, thế chấp 50%, lãi 10%, bán nhà 50%) thì **làm tròn lên 10K**.

## Thành phần & thiết lập ván

Mỗi người nhận một xấp tiền (mặc định 4×200K + 3×100K + 4×50K + 5×20K + 10×10K = 1.500K) và đứng tại ô Bắt đầu; người tung tổng 2 xúc xắc cao nhất đi trước, sau đó đi theo chiều kim đồng hồ.

| Thành phần | Số lượng | Ghi chú |
| --- | --- | --- |
| Người chơi | 2–4 (phase 1), 2–6 (phase 2) | Có thể thêm bot sau |
| Xúc xắc | 2 con 6 mặt | RNG phải chạy trên server |
| Tiền khởi đầu | 1.500K / người = 4×200K + 3×100K + 4×50K + 5×20K + 10×10K | Ngân hàng không bao giờ hết tiền |
| Nhà | 32 cái | Giới hạn cứng của ngân hàng |
| Khách sạn | 12 cái | Giới hạn cứng của ngân hàng |
| Thẻ Cơ hội | 16 | Xáo khi bắt đầu, rút từ trên, trả về đáy |
| Thẻ Khí vận | 16 | Như trên |
| Giấy chứng nhận (sổ đỏ) | 28 | 22 đất + 4 bến xe + 2 công ty |

- Ngân hàng (bank) do server giữ, không phải một người chơi. Bank bán đất, bán nhà, cho vay thế chấp, thu thuế/phạt.
- Tiền của người chơi là công khai với mọi người (khác bản giấy nhưng tiện cho online).
- 32 nhà / 12 khách sạn vẫn giữ nguyên cho 6 người — khan hiếm nhà là một phần chiến thuật.

## Bàn cờ 40 ô (bản Việt)

Tên ô là bản Việt hoá do mình đặt (tăng dần từ đường Hà Nội bình dân đến phố đắt nhất Sài Gòn); giá và tiền thuê giữ đúng bảng cổ điển để game đã được cân bằng sẵn. Đổi tên thoải mái, đừng đổi số nếu chưa playtest.

Cột "Thuê" = không nhà · 1 nhà · 2 · 3 · 4 · khách sạn. Giá trị thế chấp mọi ô = 50% giá mua, làm tròn lên 10K (công ty 150 → 80, Nguyễn Huệ 350 → 180). Tiền thuê đã làm tròn theo D28.

| # | Ô | Nhóm | Giá | Thuê | Giá nhà |
| --- | --- | --- | --- | --- | --- |
| 0 | Bắt đầu | Góc | — | Qua ô nhận 200 | — |
| 1 | Đê La Thành | Nâu | 60 | 10 · 20 · 30 · 90 · 160 · 250 | 50 |
| 2 | Khí vận | Thẻ | — | Rút thẻ | — |
| 3 | Kim Mã | Nâu | 60 | 10 · 20 · 60 · 180 · 320 · 450 | 50 |
| 4 | Thuế thu nhập | Thuế | — | Nộp 200 | — |
| 5 | Bến xe Mỹ Đình | Bến xe | 200 | Xem mục tiền thuê | — |
| 6 | Giải Phóng | Xanh nhạt | 100 | 10 · 30 · 90 · 270 · 400 · 550 | 50 |
| 7 | Cơ hội | Thẻ | — | Rút thẻ | — |
| 8 | Láng | Xanh nhạt | 100 | 10 · 30 · 90 · 270 · 400 · 550 | 50 |
| 9 | Nguyễn Trãi | Xanh nhạt | 120 | 10 · 40 · 100 · 300 · 450 · 600 | 50 |
| 10 | Nhà tù / Thăm tù | Góc | — | — | — |
| 11 | Cầu Giấy | Hồng | 140 | 10 · 50 · 150 · 450 · 630 · 750 | 100 |
| 12 | Công ty Điện lực | Công ty | 150 | Xem mục tiền thuê | — |
| 13 | Xuân Thủy | Hồng | 140 | 10 · 50 · 150 · 450 · 630 · 750 | 100 |
| 14 | Phạm Hùng | Hồng | 160 | 20 · 60 · 180 · 500 · 700 · 900 | 100 |
| 15 | Ga Hà Nội | Bến xe | 200 | Xem mục tiền thuê | — |
| 16 | Kim Liên | Cam | 180 | 20 · 70 · 200 · 550 · 750 · 950 | 100 |
| 17 | Khí vận | Thẻ | — | Rút thẻ | — |
| 18 | Bà Triệu | Cam | 180 | 20 · 70 · 200 · 550 · 750 · 950 | 100 |
| 19 | Hai Bà Trưng | Cam | 200 | 20 · 80 · 220 · 600 · 800 · 1000 | 100 |
| 20 | Bãi đậu xe miễn phí | Góc | — | Không có gì xảy ra | — |
| 21 | Lý Thường Kiệt | Đỏ | 220 | 20 · 90 · 250 · 700 · 880 · 1050 | 150 |
| 22 | Cơ hội | Thẻ | — | Rút thẻ | — |
| 23 | Tràng Tiền | Đỏ | 220 | 20 · 90 · 250 · 700 · 880 · 1050 | 150 |
| 24 | Hàng Bài | Đỏ | 240 | 20 · 100 · 300 · 750 · 930 · 1100 | 150 |
| 25 | Ga Sài Gòn | Bến xe | 200 | Xem mục tiền thuê | — |
| 26 | Nam Kỳ Khởi Nghĩa | Vàng | 260 | 30 · 110 · 330 · 800 · 980 · 1150 | 150 |
| 27 | Lê Lợi | Vàng | 260 | 30 · 110 · 330 · 800 · 980 · 1150 | 150 |
| 28 | Công ty Cấp nước | Công ty | 150 | Xem mục tiền thuê | — |
| 29 | Lê Duẩn | Vàng | 280 | 30 · 120 · 360 · 850 · 1030 · 1200 | 150 |
| 30 | Vào tù | Góc | — | Đi thẳng vào tù | — |
| 31 | Hàm Nghi | Xanh lá | 300 | 30 · 130 · 390 · 900 · 1100 · 1280 | 200 |
| 32 | Pasteur | Xanh lá | 300 | 30 · 130 · 390 · 900 · 1100 · 1280 | 200 |
| 33 | Khí vận | Thẻ | — | Rút thẻ | — |
| 34 | Tôn Đức Thắng | Xanh lá | 320 | 30 · 150 · 450 · 1000 · 1200 · 1400 | 200 |
| 35 | Bến xe Miền Đông | Bến xe | 200 | Xem mục tiền thuê | — |
| 36 | Cơ hội | Thẻ | — | Rút thẻ | — |
| 37 | Nguyễn Huệ | Xanh đậm | 350 | 40 · 180 · 500 · 1100 · 1300 · 1500 | 200 |
| 38 | Thuế xa xỉ | Thuế | — | Nộp 100 | — |
| 39 | Đồng Khởi | Xanh đậm | 400 | 50 · 200 · 600 · 1400 · 1700 · 2000 | 200 |

Giá khách sạn = giá nhà của nhóm đó, trả kèm 4 nhà đang có về ngân hàng.

## Lượt chơi

Mỗi lượt: tung 2 xúc xắc, đi đúng tổng số ô theo chiều kim đồng hồ, xử lý ô vừa dừng, rồi được quản lý tài sản trước khi kết thúc.

1. **Tung xúc xắc** (nếu đang ở tù thì theo mục Tù).
2. **Di chuyển.** Đi qua hoặc dừng đúng ô Bắt đầu → nhận 200 từ ngân hàng. Bị đưa vào tù thì không nhận.
3. **Xử lý ô dừng:**
   - Đất/bến xe/công ty chưa ai mua → mua theo giá in, hoặc không mua (ô ở lại ngân hàng).
   - Ô của người khác → trả tiền thuê (trừ khi ô đang thế chấp).
   - Cơ hội / Khí vận → rút thẻ và làm theo ngay.
   - Thuế → nộp cho ngân hàng.
   - Vào tù → đi thẳng vào ô 10, lượt kết thúc ngay.
4. **Quản lý tài sản** (tuỳ chọn): xây/bán nhà, thế chấp/chuộc, giao dịch với người khác.
5. **Kết thúc lượt** — trừ khi vừa tung đôi.

**Tung đôi** (2 xúc xắc cùng mặt): xử lý ô xong thì được tung thêm một lần. Tung đôi 3 lần liên tiếp trong cùng một lượt → vào tù ngay, không di chuyển theo lần tung thứ ba.

Người chơi được giao dịch, xây nhà, thế chấp cả ngoài lượt của mình ở bản giấy. Online nên chỉ cho xây nhà trong lượt mình, còn giao dịch và thế chấp (để có tiền trả nợ) thì cho bất cứ lúc nào.

## Mua đất, đấu giá & tiền thuê

Dừng ở ô chưa có chủ: mua theo giá in hoặc bỏ qua; bỏ qua thì ô vẫn thuộc ngân hàng, người sau dừng ở đó lại được mua. Không đấu giá (chốt 01/12/2026).

**Đấu giá** (luật nhà `auction`, mặc định tắt)

- Tất cả người chơi (kể cả người vừa từ chối) đều được trả giá, bắt đầu từ 1, không cần theo giá in.
- Giá cao nhất thắng; không ai trả thì ô vẫn thuộc ngân hàng.
- Gợi ý online: mỗi lần trả giá đặt lại đồng hồ 10 giây; hết giờ là chốt. Không cho trả quá số tiền mặt đang có.

**Tiền thuê đất**

- Không nhà: theo bảng. Sở hữu trọn nhóm màu (và không ô nào trong nhóm bị thế chấp) → thuê ô trống nhân đôi.
- Có nhà/khách sạn: theo cột tương ứng trong bảng.
- Ô đang thế chấp: không thu tiền thuê.
- Chủ đất đang ở tù vẫn thu tiền thuê bình thường.
- Bản giấy: chủ quên đòi tới khi người thứ hai sau đó bắt đầu lượt thì mất. Online: tự động trừ, bỏ luật này.

**Bến xe** (4 ô) — thuê theo số bến cùng chủ sở hữu:

| Số bến sở hữu | Tiền thuê |
| --- | --- |
| 1 | 30 |
| 2 | 50 |
| 3 | 100 |
| 4 | 200 |

**Công ty Điện lực / Cấp nước** — thuê tính theo tổng xúc xắc người vừa tung để đến ô: sở hữu 1 công ty → 4 × tổng; sở hữu cả 2 → 10 × tổng (làm tròn lên 10K, VD 4 × 7 = 28 → 30). Bến xe và công ty không xây nhà được.

## Xây nhà & khách sạn

Chỉ được xây khi sở hữu trọn một nhóm màu và không ô nào trong nhóm đang thế chấp.

- **Xây đều:** chênh lệch số nhà giữa các ô cùng nhóm tối đa 1. Muốn có nhà thứ 2 ở ô A thì mọi ô trong nhóm phải có ít nhất 1 nhà.
- Tối đa 4 nhà/ô. Có 4 nhà trên mọi ô của nhóm → được nâng lên 1 khách sạn (trả giá nhà thêm 1 lần, 4 nhà trả về ngân hàng). Mỗi ô tối đa 1 khách sạn.
- **Bán nhà** lại cho ngân hàng bất cứ lúc nào với 50% giá xây, cũng phải bán đều. Bán khách sạn = nhận 50% và đổi lại 4 nhà (nếu ngân hàng còn đủ nhà), hoặc bán thẳng xuống số nhà ngân hàng còn cung cấp được.
- **Khan hiếm nhà:** ngân hàng hết nhà thì không ai xây được nữa. Nếu còn ít nhà mà nhiều người cùng muốn mua → đấu giá từng căn. Thiếu nhà thì không được nhảy thẳng lên khách sạn: vẫn phải có đủ 4 nhà trên mỗi ô trước.
- Giao dịch đất có nhà: phải bán hết nhà của cả nhóm màu đó về ngân hàng trước.

## Tù

Vào tù = đặt quân thẳng vào ô 10, không qua Bắt đầu, không nhận 200, lượt kết thúc ngay (kể cả khi vừa tung đôi).

**Bị vào tù khi:** dừng ở ô Vào tù (30); rút thẻ "Vào tù"; tung đôi 3 lần liên tiếp.

**Ra tù** — đầu mỗi lượt ở tù, chọn một:

1. Trả phạt 50 rồi tung và đi bình thường.
2. Dùng thẻ "Ra tù miễn phí" (có thể mua lại từ người khác).
3. Tung thử đôi: ra đôi → ra tù và đi theo số đó, nhưng **không** được tung thêm. Không ra đôi → ở lại. Trượt lần thứ 3 → bắt buộc trả 50 và đi theo số vừa tung.

**Thăm tù:** dừng ở ô 10 do tung xúc xắc bình thường thì chỉ là ghé thăm, không bị gì. State cần phân biệt `inJail` với `position = 10`.

## Thẻ Cơ hội & Khí vận

Mỗi bộ 16 thẻ. Hiệu ứng và số tiền giữ đúng bộ cổ điển (để game không lệch), còn lời trên thẻ viết lại theo chuyện đời sống Việt. Không tìm thấy nguồn nào công bố nguyên văn thẻ của các bộ cờ bán ở VN, nên phần lời là viết mới. Cơ hội hay làm quân di chuyển; Khí vận chủ yếu là thu/chi tiền.

Thẻ "Ra tù miễn phí" được giữ lại (không trả về đáy) cho đến khi dùng hoặc bán. Thẻ "tiến tới ô X" mà đi qua Bắt đầu thì vẫn nhận 200.

**Cơ hội (16)**

| # | Lời trên thẻ | Hiệu ứng (code) |
| --- | --- | --- |
| 1 | Có bồ mới, đi cà phê sang chảnh. Tiến tới Đồng Khởi. | `moveTo(39)` |
| 2 | Sếp réo lên công ty gấp. Về ô Bắt đầu, nhận 200. | `moveTo(0)` |
| 3 | Có hẹn bia hơi với tụi bạn. Tiến tới Hàng Bài; qua Bắt đầu nhận 200. | `moveTo(24)` |
| 4 | Nợ tiền nhà, bị chủ trọ đuổi. Tiến tới Cầu Giấy; qua Bắt đầu nhận 200. | `moveTo(11)` |
| 5 | Tết về quê, bị hỏi "bao giờ cưới". Ra bến xe gần nhất. Có chủ: trả thuê gấp đôi. Chưa có chủ: được mua. | `nearest('station', rent ×2)` |
| 6 | Bị người yêu đá, đi Đà Lạt "chữa lành". Như thẻ 5. | `nearest('station', rent ×2)` |
| 7 | Tiền điện tháng 6 gấp ba, đi cãi. Tới công ty gần nhất; có chủ: tung lại, trả 10 × tổng. | `nearest('utility', ×10)` |
| 8 | Cổ phiếu "lùa gà" lại lời. Nhận 50. | `gain(50)` |
| 9 | Có anh "làm to" bảo kê. Thẻ Ra tù miễn phí. | `jailFreeCard` |
| 10 | Quên khóa xe. Lùi 3 ô. | `moveBy(-3)` |
| 11 | Nhậu xong lái xe, dính nồng độ cồn. Vào tù. | `goToJail` |
| 12 | Mưa to, nhà dột như rổ. Trả 30 mỗi nhà, 100 mỗi khách sạn. | `repairs(30, 100)` |
| 13 | Đậu xe vỉa hè, bị cẩu. Nộp 20. | `pay(20)` |
| 14 | Cả hội lên Sa Pa "săn mây". Tiến tới Bến xe Mỹ Đình; qua Bắt đầu nhận 200. | `moveTo(5)` |
| 15 | Lên chức, bị bắt khao. Trả mỗi người 50. | `payEach(50)` |
| 16 | Tới lượt hốt hụi. Nhận 150. | `gain(150)` |

**Khí vận (16)**

| # | Lời trên thẻ | Hiệu ứng (code) |
| --- | --- | --- |
| 1 | Chốt được deal, sếp thưởng nóng. Về ô Bắt đầu, nhận 200. | `moveTo(0)` |
| 2 | Trúng vé số, đãi cả xóm. Nhận 200. | `gain(200)` |
| 3 | Ăn ốc vỉa hè, đau bụng cả đêm. Trả 50. | `pay(50)` |
| 4 | Bán coin đúng đỉnh. Nhận 50. | `gain(50)` |
| 5 | Có chú làm công an phường. Thẻ Ra tù miễn phí. | `jailFreeCard` |
| 6 | Đánh bài ngày Tết, bị báo công an. Vào tù. | `goToJail` |
| 7 | Có thưởng tháng 13. Nhận 100. | `gain(100)` |
| 8 | Được hoàn thuế, đủ hai ly trà sữa. Nhận 20. | `gain(20)` |
| 9 | Cưới vợ, bạn bè đi phong bì. Mỗi người đưa bạn 10. | `collectEach(10)` |
| 10 | Bảo hiểm đáo hạn. Nhận 100. | `gain(100)` |
| 11 | Nhậu quá đà, đi truyền nước. Trả 100. | `pay(100)` |
| 12 | Đóng tiền học thêm cho con. Trả 50. | `pay(50)` |
| 13 | Làm logo cho quán nhậu, giá bèo. Nhận 30. | `gain(30)` |
| 14 | Phường thu tiền làm hẻm. Trả 40 mỗi nhà, 120 mỗi khách sạn. | `repairs(40, 120)` |
| 15 | Giải khuyến khích karaoke khu phố. Nhận 10. | `gain(10)` |
| 16 | Bán mảnh vườn ông bà để lại. Nhận 100. | `gain(100)` |

"Gần nhất" = ô loại đó gần nhất phía trước theo chiều đi. Tiền trong ngoặc là đơn vị game (hiển thị `×1.000đ` nếu muốn).

**Bộ mở rộng Việt Nam (tuỳ chọn, flag `vnExpansion`)** — xáo thêm 6 thẻ vào mỗi bộ (thành 22). Có 2 cơ chế mới: mất lượt và sốt đất. Ván sẽ “hay hên xui” hơn, nên mặc định tắt.

| Bộ | Lời trên thẻ | Hiệu ứng (code) |
| --- | --- | --- |
| Cơ hội | Kẹt xe ngã tư Hàng Xanh. Mất 1 lượt. | `skipTurn(1)` |
| Cơ hội | Đường ngập, xe chết máy. Lùi về bến xe gần nhất phía sau; có chủ thì trả thuê. | `nearestBack('station')` |
| Cơ hội | Sốt đất! Chọn 1 ô của bạn: thuê x2 tới lượt kế của bạn. | `landFever(1 round)` |
| Cơ hội | Livestream xả kho cháy đơn. Nhận 100. | `gain(100)` |
| Cơ hội | Mua đất dự án ma, cò ôm tiền chạy. Mất 100. | `pay(100)` |
| Cơ hội | Bỏ việc đi phượt xuyên Việt. Tiến tới Ga Sài Gòn; qua Bắt đầu nhận 200. | `moveTo(25)` |
| Khí vận | Mùng 1 đi chúc Tết. Mỗi người lì xì bạn 20. | `collectEach(20)` |
| Khí vận | Rằm tháng Bảy cúng cô hồn. Trả 30. | `pay(30)` |
| Khí vận | Góp tiền xây nhà thờ họ. Trả 30. | `pay(30)` |
| Khí vận | Nhậu say, sáng không dậy nổi. Mất 1 lượt. | `skipTurn(1)` |
| Khí vận | Trúng số, giấu vợ. Nhận 50. | `gain(50)` |
| Khí vận | Con đậu đại học. Mỗi người mừng bạn 10. | `collectEach(10)` |

Cân bằng bộ mở rộng: tiền ra/vào ngân hàng của 6 thẻ Cơ hội là +100 −100 = 0, của 6 thẻ Khí vận là −30 −30 +50 = −10; lì xì và mừng đỗ chỉ chuyển tiền giữa người chơi. Nên bật bộ này không làm lạm phát tiền. Luật mất lượt: nếu đang ở tù thì lượt bị mất vẫn tính là một lượt trong tù.

## Thuế, Bãi đậu xe, thế chấp & giao dịch

- **Thuế thu nhập (ô 4):** nộp 200. **Thuế xa xỉ (ô 38):** nộp 100. Tiền về ngân hàng.
- **Bãi đậu xe miễn phí (ô 20):** luật gốc không có gì xảy ra. (Luật nhà "hũ tiền" ở mục dưới.)

**Thế chấp**

- Chỉ thế chấp ô không có nhà; có nhà trong nhóm thì phải bán hết nhà nhóm đó trước.
- Nhận ngay 50% giá mua từ ngân hàng. Ô vẫn của mình nhưng không thu thuê.
- Chuộc lại: trả giá trị thế chấp + 10% lãi (làm tròn lên 10K, ít nhất 10K).
- Mua lại ô đang thế chấp từ người khác: trả ngay 10% lãi; sau đó chuộc luôn (trả gốc) hoặc để đó (sau này chuộc vẫn phải trả thêm 10% lần nữa).

**Giao dịch giữa người chơi**

- Đổi bất kỳ tổ hợp nào: đất chưa có nhà, tiền mặt, thẻ Ra tù miễn phí. Giá tuỳ thoả thuận.
- Không được cho vay tiền hay giao dịch nhà riêng lẻ (nhà chỉ mua/bán với ngân hàng).
- Online: một lời đề nghị (offer) → bên kia chấp nhận / từ chối / trả giá lại. Server kiểm tra lại quyền sở hữu ngay trước khi chốt.

## Phá sản & kết thúc ván

Người còn lại cuối cùng sau khi mọi người khác phá sản là người thắng.

1. Nợ nhiều hơn tiền mặt → bắt buộc gom tiền: bán nhà (50%, làm tròn lên 10K), thế chấp đất, giao dịch với người khác.
2. Gom hết vẫn không đủ → **phá sản**, bị loại.
3. **Nợ người chơi khác:** toàn bộ tiền, đất, thẻ Ra tù chuyển cho chủ nợ (nhà đã được bán về ngân hàng trước đó). Đất đang thế chấp: chủ nợ trả ngay 10% lãi, chuộc sau hoặc ngay tuỳ ý.
4. **Nợ ngân hàng** (thuế, thẻ): toàn bộ tài sản về ngân hàng; đất được giải thế chấp và về lại ngân hàng (bật luật nhà `auction` thì đấu giá lại từng ô cho những người còn lại). Thẻ Ra tù trả về đáy bộ bài.

**Ván ngắn (tuỳ chọn, nên có cho online):** đặt giới hạn thời gian hoặc số vòng. Hết giờ thì tính tài sản: tiền mặt + giá in của đất (ô thế chấp tính 50%) + giá xây nhà/khách sạn. Người giàu nhất thắng.

## Luật nhà phổ biến ở VN (bật/tắt khi tạo phòng)

Mặc định tất cả tắt để ra đúng luật chuẩn; cho chủ phòng bật từng cái.

| Flag | Luật | Mặc định |
| --- | --- | --- |
| `freeParkingPot` | Tiền thuế/phạt dồn vào hũ ở Bãi đậu xe; ai dừng ở đó ăn hết | Tắt |
| `doubleOnGo` | Dừng đúng ô Bắt đầu nhận 400 thay vì 200 | Tắt |
| `auction` | Từ chối mua thì ô được đem ra đấu giá cho mọi người | Tắt |
| `noRentInJail` | Chủ đất đang ở tù không thu thuê | Tắt |
| `festival` | Kiểu ZingPlay: dừng ô Lễ hội (thay Bãi đậu xe) → chọn 1 ô của mình, thuê x2 cho đến khi có lễ hội mới | Tắt |
| `rentMult` | Hệ số tiền thuê: x1 (đúng bảng) · x1,5 · x2 · x3, áp cho đất, bến xe, công ty | x2 |
| `startCash` | Tiền khởi đầu, mỗi mức là một xấp tiền cố định (1.500 / 2.000 / 2.500, xem D28) | 1.500 |
| `turnTimer` | Giây tối đa mỗi lượt trước khi tự kết thúc | 60 |
| `timeLimit` | Ván ngắn: phút tối đa, hết giờ tính tài sản | Tắt |

Luật Lễ hội được các bài hướng dẫn ZingPlay mô tả là tổ chức lễ hội trên ô đất của mình để giá đất tăng gấp đôi ([Mytour](https://mytour.vn/vi/blog/bai-viet/bi-quyet-thang-co-ty-phu-huong-dan-luat-choi-meo-chien-thuat-hieu-qua.html)); chi tiết (kéo dài bao lâu, cộng dồn không) là do mình tự định.

Các luật kiểu ZingPlay (Côn Đảo, mua lại đất, thắng nhanh…) để riêng, làm sau: Chế độ ZingPlay (làm sau)

## Ghi chú cho dev

Cài game thành một state machine chạy trên server; client chỉ gửi ý định (`ROLL`, `BUY`, `BID`, `BUILD`, `MORTGAGE`, `TRADE_OFFER`, `END_TURN`) và hiển thị state server trả về.

&#91;embedded content: vòng đời một lượt · 7 trạng thái\]

Thiếu tiền mà gom đủ thì trả nợ rồi đi tiếp sang Quản lý tài sản; chỉ phá sản mới nhảy thẳng tới Kết thúc lượt.

- **Server-authoritative:** xúc xắc, xáo bài, tiền, quyền sở hữu đều tính trên server. Client không bao giờ tự tung.
- **Realtime:** WebSocket (Socket.IO / ws), mỗi phòng một room; broadcast state sau mỗi action. Lưu log action để replay và reconnect.
- **Data-driven:** để bàn cờ, thẻ, luật nhà trong JSON (đúng các bảng ở trên) — đổi tên/giá không cần sửa code.
- **Ngắt kết nối / rời phòng giữa ván:** giữ ghế 120 giây để vào lại; quá hạn thì bot chơi thay cho tới khi người đó quay lại.
- **Phase 1 → 2:** đừng hard-code 4. Để `maxPlayers` trong config phòng ngay từ đầu, UI bàn cờ chừa sẵn chỗ cho 6 quân trên một ô và 6 panel người chơi. Luật không đổi khi lên 6 người.
- **Test trước:** viết unit test cho rule engine với xúc xắc cố định (seed) — đặc biệt xây đều, thế chấp, phá sản, thẻ "tới bến xe gần nhất".

**Lưu ý bản quyền khi đưa lên domain thật:** tên MONOPOLY, logo, thiết kế bàn cờ đặc trưng, 4 ô góc và nhân vật Mr. Monopoly là thương hiệu của Hasbro ([Hasbro](https://instructions.hasbro.com/en-us/instruction/monopoly-game)). Chạy local cho bạn bè chơi thì không sao; công khai thì nên dùng tên riêng (ví dụ "Cờ Tỷ Phú" + tên game của bạn), art tự vẽ, không nhắc chữ Monopoly. Mình không phải luật sư — nếu tính kiếm tiền thì nên hỏi người có chuyên môn.

## Nguồn

- [FPT Shop — Hướng dẫn cách chơi cờ tỷ phú](https://fptshop.com.vn/tin-tuc/danh-gia/cach-choi-co-ty-phu-172607)
- [Hoàng Hà Mobile — Cờ tỷ phú Monopoly](https://hoanghamobile.com/tin-tuc/monopoly/)
- [Shop Trẻ Thơ — Bộ cờ tỷ phú bản tiếng Việt](https://shoptretho.com.vn/tin-tuc/gioi-thieu-bo-co-ty-phu-thong-minh-phien-ban-tieng-viet)
- [Tuticare — Bộ cờ tỷ phú](https://www.tuticare.com/bo-co-ty-phu-227-item9278.html)
- [Cờ Vua — Cách chơi Cờ tỷ phú Việt Nam](https://covua.net.vn/cach-choi-co-ty-phu-viet-nam-moi-nhat-vua-choi-vua-hoc)
- [Mytour — Luật chơi & ô Lễ hội](https://mytour.vn/vi/blog/bai-viet/bi-quyet-thang-co-ty-phu-huong-dan-luat-choi-meo-chien-thuat-hieu-qua.html)
- [Hasbro — Monopoly instructions](https://instructions.hasbro.com/en-us/instruction/monopoly-game)

Đã đối chiếu (30/11/2026): giá đất, giá nhà, tiền thuê 22 ô, bến xe, công ty, thuế, luật tù, thế chấp và 16 thẻ Cơ hội đều khớp bản Mỹ sau 2008. Thẻ Khí vận "Viện phí" có nguồn ghi 50, doc giữ 100 — tuỳ chọn. Nguồn đối chiếu: [Wikibooks — Properties reference](https://en.wikibooks.org/wiki/Monopoly/Properties_reference), [Wikibooks — Official Rules](https://en.wikibooks.org/wiki/Monopoly/Official_Rules), [Monopoly Wiki — Chance](https://monopoly.fandom.com/wiki/Chance), [Monopoly Wiki — Community Chest](<https://monopoly.fandom.com/wiki/Community_Chest_(card)>).
