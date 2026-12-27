# Hướng Dẫn & Tóm Tắt Các Vòng Chơi Còn Lại — Orbis Winter Games

Dùng tài liệu này (kèm file `EXPORT_CAU_HOI_CAC_VONG.md`) để giao cho Gemini hiểu toàn bộ luật chơi, nhịp độ, yêu cầu độ khó và cấu trúc JSON nhằm tự soạn câu hỏi mới cho các vòng còn lại của sự kiện **Orbis Winter Games** (chủ đề **Epic Seven**).

---

## 1. Bối cảnh chung

- **Game / Chủ đề:** **Epic Seven (E7)** — Ngôn ngữ **Tiếng Việt** (giữ nguyên thuật ngữ tiếng Anh quen thuộc trong game như *Speed, CR, Buff/Debuff, Hunt, Artifact, Soulburn, ML5★...*).
- **Hình thức chơi:** Chia cặp 2 người/đội thi đấu trực tiếp qua web.
- **File cấu hình gốc:** `server/data/content.json`.
- **Tránh trùng lặp:** Tham khảo danh sách câu hỏi đã có trong `EXPORT_CAU_HOI_CAC_VONG.md` (Vòng 1–4 và bộ câu mẫu hiện có ở V5, V6, V8) để không soạn trùng ý hoặc trùng câu.

---

## 2. Chi tiết các vòng chơi còn lại (V5 → Chung Kết)

### Vòng 5 • Bom Quà Nổ (`BOMB_PASS`)
- **Luật chơi & nhịp độ:**
  - Thời lượng mỗi lượt bom: **`45 giây`** (`durationSec: 45`).
  - Đội đang giữ **Bom Quà** phải **trả lời đúng 1 câu trắc nghiệm 4 đáp án (A/B/C/D)** để ném bom sang đội khác.
  - Chuyển bom thành công: **`+80 điểm`** (`passReward`). Hết giờ mà đội nào còn giữ bom sẽ bị nổ: **`-180 điểm`** (`explodePenalty`), các đội sống sót nhận **`+150 điểm`** (`survivorBonus`).
- **Yêu cầu soạn câu hỏi:**
  - **Loại:** Trắc nghiệm 4 lựa chọn (`options` gồm 4 chuỗi, `correctIndex` từ `0` đến `3`).
  - **Độ dài & độ khó:** **Rất ngắn gọn, đọc hiểu trong 2–3 giây** (do áp lực đồng hồ đếm ngược liên tục). Độ khó **Dễ – Trung bình** (nhận diện hệ nguyên tố, Class, Artifact đặc trưng, Hunt, cơ chế cơ bản, chỉ số phổ thông).
  - **Số lượng đề xuất:** Hiện có 14 câu (`bp1`–`bp14`) — nên soạn thêm hoặc thay mới khoảng **20–30 câu** để xoay vòng liên tục không bị lặp.
- **Format JSON (`bombPass.questions`):**
```json
{
  "id": "bp1",
  "prompt": "Câu hỏi ngắn gọn 1–2 dòng?",
  "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
  "correctIndex": 0
}
```

---

### Vòng 6 • Đánh World Boss (`BOSS_RAID`)
- **Luật chơi & nhịp độ:**
  - Cả phòng hợp sức đánh **Straze Đêm Đông (World Boss)** trong **`75 giây`** (`durationSec: 75`), HP Boss tỉ lệ theo số đội (`baseHpPerPair: 3800`, tối thiểu `minHp: 14000`).
  - Các đội trả lời liên tục câu hỏi trắc nghiệm 4 đáp án để gây sát thương: trả lời đúng thường gây **`250 dmg`** (`baseDamage`), kích hoạt Soulburn gây **`900 dmg`** (`soulburnDamage`). Đội tung đòn **Last Hit** kết liễu Boss nhận thưởng lớn **`+300 điểm`** (`lastHitBonus`).
- **Yêu cầu soạn câu hỏi:**
  - **Loại:** Trắc nghiệm 4 lựa chọn (`options` gồm 4 chuỗi, `correctIndex` từ `0` đến `3`).
  - **Độ dài & độ khó:** **Ngắn, dứt khoát, tốc độ cao** để người chơi trả lời liên tục xả damage trong 75 giây. Độ khó **Dễ – Trung bình** (tên skill, Hero, nguyên tố, trang bị, cơ chế chiến đấu).
  - **Số lượng đề xuất:** Hiện có 12 câu (`br1`–`br12`) — với nhịp 75 giây cả phòng cùng đánh liên tục, nên có ít nhất **25–35 câu** để tránh lặp lại quá nhanh.
- **Format JSON (`bossRaid.questions`):**
```json
{
  "id": "br1",
  "prompt": "Câu hỏi ngắn gọn tốc độ cao?",
  "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
  "correctIndex": 0
}
```

---

### Vòng 7 • Cầu Băng Sinh Tồn (`GLASS_BRIDGE`) — *Không cần soạn câu hỏi*
- **Luật chơi:** Gồm **`6 bước`** (`totalSteps: 6`), mỗi bước có **`8 giây`** (`stepDurationSec: 8`) để mỗi đội chọn nhảy ô **Trái** hoặc **Phải**. Mốc điểm thưởng tăng dần theo từng bước: `[60, 90, 120, 160, 220, 350]`.
- **Ghi chú:** Vòng này thuần may rủi/chiến thuật chọn ô, **không sử dụng ngân hàng câu hỏi**.

---

### Vòng 8 • Về Đích Soulburn (`SOULBURN_FINALE`)
- **Luật chơi & nhịp độ:**
  - Mô phỏng vòng **Về Đích** của *Đường lên đỉnh Olympia*: mỗi cặp có **`3 lượt`** (`questionsPerPair: 3`), tự chọn gói câu hỏi theo 3 mức điểm:
    - **Gói `100` điểm:** thời gian **`10 giây`** (`tierTimeLimitSec["100"]: 10`)
    - **Gói `200` điểm:** thời gian **`12 giây`** (`tierTimeLimitSec["200"]: 12`)
    - **Gói `300` điểm:** thời gian **`15 giây`** (`tierTimeLimitSec["300"]: 15`)
  - Có cơ chế **Khắc ấn Soulburn (Ngôi sao hy vọng)**: nếu bật Soulburn, trả lời đúng được **×2 điểm**, trả lời sai bị **trừ thẳng điểm gốc** của gói đó.
- **Yêu cầu soạn câu hỏi:**
  - **Loại:** **Tự luận ngắn / Điền đáp án** (KHÔNG phải trắc nghiệm). Người chơi gõ câu trả lời ngắn gọn, hệ thống tự đối chiếu qua mảng `acceptedAnswers` (viết thường, nên liệt kê thêm biến thể viết tắt / không dấu để dễ chấm).
  - **Phân tầng độ khó rõ rệt theo `tier` (`100` / `200` / `300`):**
    - **`100` điểm (Dễ):** Kiến thức phổ thông ai chơi E7 cũng biết (Linh thú, Hunt cơ bản, Pity, Speed Set, MolaGora...).
    - **`200` điểm (Trung bình – Khá):** Chi tiết kỹ năng, Artifact cụ thể, chỉ số buff/debuff chính xác, cốt truyện phụ / Moonlight Theater.
    - **`300` điểm (Khó / Chuyên sâu):** Lore sâu (Episode 1–5, tên vũ khí/hành tinh/tổ chức), công thức cơ chế (ER vs Eff, roll substat Lv.85, nội tại đặc biệt của ML5★).
  - **Số lượng đề xuất:** Hiện có 36 câu (mỗi mức `100` / `200` / `300` có 12 câu). Có thể soạn thêm hoặc thay mới đều ở cả 3 gói để đủ cho nhiều đội chọn không bị cạn câu.
- **Format JSON (`soulburnFinale.questions`):**
```json
{
  "id": "sb-100-1",
  "tier": 100,
  "prompt": "Câu hỏi tự luận ngắn, chỉ có 1 đáp án duy nhất rõ ràng?",
  "answer": "Tên đáp án chuẩn hiển thị",
  "acceptedAnswers": ["dap an chuan", "viet tat", "khong dau"],
  "hint": "(Tùy chọn) Gợi ý ngắn"
}
```

---

### Chung Kết • Chia Hay Cướp (`SPLIT_STEAL`) — *Không cần soạn câu hỏi*
- **Luật chơi:** Cặp đôi đứng Top 1 bước vào đối mặt 1v1: có **`60 giây`** (`debateDurationSec: 60`) tranh luận trước toàn server rồi bí mật bấm **SPLIT (Chia đôi 50/50)** hoặc **STEAL (Cướp sạch 100%)**. Nếu cả hai cùng STEAL sẽ mất trắng thành Giveaway cho cả server.
- **Ghi chú:** Vòng này **không sử dụng câu hỏi**.
