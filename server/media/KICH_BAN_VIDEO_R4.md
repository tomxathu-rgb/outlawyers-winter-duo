# Tổng hợp kịch bản Video Vòng 4 — Tăng Tốc Hero (Orbis Winter Games)

Dùng file này để đưa sang chat khác làm/dựng 4 video `.mp4` (đặt vào `server/media/` và khai báo trong `server/data/content.json`).

---

## Quy tắc dựng chung (bắt buộc cho cả 4 video)

- **Định dạng:** `.mp4` (hoặc `.webm`), **16:9**, **720p**, khuyến nghị **< 20MB / video**.
- **Thời lượng chuẩn:** **28 giây / video** (`00:00 – 00:24` chạy 4 manh mối × 6 giây; `00:24 – 00:28` lật đáp án).
- **Phong cách hình ảnh (khớp giao diện Orbis Winter Games):**
  - Kiểu chương trình **Đường lên đỉnh Olympia (Tăng Tốc)**: có đồng hồ đếm ngược 24s, thanh tiến độ chạy `0% → 100%`, nhãn mốc điểm sáng dần (`400 → 300 → 200 → 100`).
  - Bảng màu retro pixel-arcade: nền tối `#050a14`, viền/điểm nhấn cyan `#00e5ff`, hồng/đỏ `#ff2e74`, vàng `#ffd166`, xanh lá `#10e58f`, góc vuông sắc nét `0px` (không bo tròn, không blur kính).
- **Quy tắc tiết lộ manh mối:**
  - **Không** lộ hệ (Element) và lớp nhân vật (Class) trước giây `00:24` (Reveal).
  - **Không** hiện hình/bóng/art hero ở **Manh mối #1, #2, #3**.
  - Chỉ mở hé clip/mảnh mờ hoặc sơ đồ ở **Manh mối #4**, và bung full nét ở **Reveal (`00:24 – 00:28`)**.
- **Quy tắc âm thanh chung:**
  - `00:00 – 00:06`: tích tắc chậm, nhạc nền tối giản.
  - `00:06`, `00:12`, `00:18`: tiếng *"Đinh!"* mở manh mối mới, nhịp nền tăng dần.
  - `00:19 – 00:24`: tích tắc dồn dập 5 giây cuối.
  - `00:24 – 00:28`: nhạc *fanfare* bùng nổ + tiếng *"Ting!"* chốt đáp án.

---

## Video #1 (`v1`) — ae-KARINA

- **File xuất đề xuất:** `server/media/r4-v1-aekarina.mp4`
- **Đáp án:** `ae-KARINA`
- **acceptedAnswers:** `["ae-karina", "ae karina", "karina", "aekarina"]`
- **Tư liệu sử dụng (chỉ dùng ảnh in-game + animation động, không lộ trước Reveal):**
  - Ảnh in-game `ae-KARINA` (`c1138_su.png` / `c1138_l.png`), icon S3 (`sk_c1138_3.png`), artifact *Rocket Punch Gauntlet* (`efk19_ico.png`)
  - Icon buff `DEF Up` (`stic_def_up.png`), khiên (`crest_shield.png`), hệ `Ice` (`ice.png`), lớp `Knight` (`knight.png`)

| Mốc thời gian | Mốc điểm | Visual trên màn hình | Chữ gợi ý (On-screen) | SFX riêng |
| :--- | :---: | :--- | :--- | :--- |
| `00:00 – 00:06` | **400 đ** | Nền tối `#050a14`, spotlight sân khấu quét chậm, **không** hình/bóng hero | **Manh mối #1:** “Có liên hệ với hình tượng **thần tượng (idol)** và **ánh đèn sân khấu**.” | Tích tắc chậm |
| `00:06 – 00:12` | **300 đ** | Nền tối, **không** hình hero. Animation thanh **Combat Readiness (CR)** tự đẩy lên (`SELF CR PUSH`) | **Manh mối #2:** “Có thể tự tăng **Combat Readiness (CR)** cho bản thân.” | *Đinh!* + *Whoosh* |
| `00:12 – 00:18` | **200 đ** | Nền tối, **không** hình hero. Thẻ **Imprint Concentration** + icon `DEF` in-game (`stic_def_up.png`) | **Manh mối #3:** “**Memory Imprint (Imprint Concentration)** của bản thân là **DEF%**.” | *Đinh!* + khóa chỉ số |
| `00:18 – 00:24` | **100 đ** | Animation **`DEF → DMG`** scaling (`crest_shield.png` + `stic_def_up.png` → thanh DMG bật cao) + ô chữ **`_ _ - _ _ _ _ _ _`** | **Manh mối #4:** “Sát thương **scale theo DEF** (Phòng thủ).” | *Đinh!* + tích tắc gấp |
| `00:24 – 00:32` | **ĐÁP ÁN** | Flash **`HẾT GIỜ!`** → Phát **animation S3 *I'll Blow You Away!*** (kèm voice & SFX gốc) → chuyển mượt sang thẻ đáp án **ae-KARINA** (`ICE • KNIGHT • DEF SCALING • Rocket Punch Gauntlet`) | **ĐÁP ÁN: ae-KARINA** — *Epic Seven × aespa • ICE • KNIGHT • Rocket Punch Gauntlet* | Voice/SFX S3 gốc + *Fanfare* + *Ting!* |

---

## Video #2 (`v2`) — Alexa

- **File xuất đề xuất:** `server/media/r4-v2-alexa.mp4`
- **Đáp án:** `Alexa`
- **acceptedAnswers:** `["alexa", "summer's disciple alexa", "sc alexa", "summer alexa"]`
- **Tư liệu cần chuẩn bị:**
  - Ảnh dòng hiệu ứng Rune: `- When attacked, if the attacker has a debuff, grants 20% damage reduction.`
  - Bộ icon phẳng: `🐉`, `1️⃣3️⃣`, `☠️`, `2️⃣`
  - Ảnh **Relationship Chart** của *Summer's Disciple Alexa* (**xóa tên góc trái trên** và **che dấu `?`** vòng tròn ở giữa — giữ rõ **Iseria** *Longing*, **Azimanum** *Longing*, **Cermia** *Friendly*, **Elson** *Friendly*)
  - Art / clip S3 **Alexa** + tạo hình SC **Summer's Disciple Alexa** (dùng ở Reveal)

| Mốc thời gian | Mốc điểm | Visual trên màn hình | Chữ gợi ý (On-screen) | SFX riêng |
| :--- | :---: | :--- | :--- | :--- |
| `00:00 – 00:06` | **400 đ** | Nền tối trung tính, **không** hình/bóng hero | **Manh mối #1:** “Thành viên của **Order of the Sword**.” | Tích tắc chậm |
| `00:06 – 00:12` | **300 đ** | Nền tối, **không** hình hero. Hiện ảnh dòng hiệu ứng: **`- When attacked, if the attacker has a debuff, grants 20% damage reduction.`** | **Manh mối #2:** “Một dòng hiệu ứng trong bộ kỹ năng của nhân vật.” | *Đinh!* |
| `00:12 – 00:18` | **200 đ** | Nền tối, **không** hình hero. 2 cụm biểu tượng: **Vũ khí** (`Dual Swords / Volleyball`) \| **Debuff** (`☠️ × 2`) | **Manh mối #3:** “**Vũ khí** và **Debuff** của nhân vật.” | *Whoosh* khi icon bật |
| `00:18 – 00:24` | **100 đ** | Hiện **sơ đồ Relationship Chart** (đã xóa tên & che dấu `?` giữa): **Iseria** *(Longing)*, **Azimanum** *(Longing)*, **Cermia** *(Friendly)*, **Elson** *(Friendly)* + ô chữ **`_ _ _ _ _`** | **Manh mối #4:** “Nhân vật trung tâm của sơ đồ quan hệ này là ai?” | Tích tắc gấp |
| `00:24 – 00:28` | **ĐÁP ÁN** | Flash → mở vòng tròn giữa lộ **Alexa**, bung full art / clip S3 *(chuyển nhanh sang **Summer's Disciple Alexa**)*. Lật ô chữ **ALEXA** | **ĐÁP ÁN: ALEXA** — *Ice • Thief (3★) • Đệ tử của Iseria & Azimanum • Huyền thoại Wyvern 13 đời đầu!* | *Fanfare* + *Ting!* |

---

## Video #3 (`v3`) — Bomb Model Kanna

- **File xuất đề xuất:** `server/media/r4-v3-kanna.mp4`
- **Đáp án:** `Bomb Model Kanna`
- **acceptedAnswers:** `["bomb model kanna", "kanna", "bm kanna"]`
- **Lưu ý:** **Không** để tên chiêu cuối (S3) ở Manh mối #4.
- **Tư liệu cần chuẩn bị:**
  - Bộ icon phẳng: `🍓`, `🐇`, `🍨`
  - Badge chữ **`EPIC SKIN`** (không lộ hình skin trước Reveal)
  - Clip S3 / splash art **Bomb Model Kanna** + ảnh **Skin Epic** (dùng ở Reveal; cắt mảnh mờ ở Mốc 4)

| Mốc thời gian | Mốc điểm | Visual trên màn hình | Chữ gợi ý (On-screen) | SFX riêng |
| :--- | :---: | :--- | :--- | :--- |
| `00:00 – 00:06` | **400 đ** | Nền tối trung tính, **không** hình/bóng hero | **Manh mối #1:** “Một búp bê tự động (**Automatic Doll**) đến từ **Politia**.” | Tích tắc chậm |
| `00:06 – 00:12` | **300 đ** | Nền tối, **không** hình hero. Hiện 3 icon: **`🍓` + `🐇` + `🍨`** | **Manh mối #2:** “Thích **dâu tây**, **thỏ** và săn lùng những tiệm **parfait** ngon nhất.” | Nhạc nhẹ đánh lừa |
| `00:12 – 00:18` | **200 đ** | Nền tối, **không** hình hero. Hiện nhãn **`EPIC SKIN`** | **Manh mối #3:** “Sở hữu **Skin Epic**.” | *Lấp lánh* nhẹ |
| `00:18 – 00:24` | **100 đ** | Hé 1 mảnh visual mờ + 2 thẻ trạng thái **`Striking Stance` ⇄ `Shelling Stance`** + ô chữ **`_ _ _ _ _`** | **Manh mối #4:** “Nội tại có **2 dạng**: **Striking Stance** và **Shelling Stance**.” | *Chuyển trạng thái* + tích tắc gấp |
| `00:24 – 00:28` | **ĐÁP ÁN** | Flash → bung full art / clip S3 *(kèm ảnh **Skin Epic**)*. Lật ô chữ **BOMB MODEL KANNA** | **ĐÁP ÁN: BOMB MODEL KANNA** — *Fire • Ranger (5★ Connection) • Artifact: Air-to-Surface Missile: MISHA* | *Fanfare* + nổ bom nhẹ + *Ting!* |

---

## Video #4 (`v4`) — Kazran

- **File xuất đề xuất:** `server/media/r4-v4-kazran.mp4`
- **Đáp án:** `Kazran`
- **acceptedAnswers:** `["kazran", "guardian kazran", "kazran guardian"]`
- **Lưu ý:** **Không** nhắc chữ *Guardian*, **không** ghi số lượt (`2T`), **không** ghi `% CR` (`30%`), **không** ghi số Soul (`40 Soul` hay vẽ 4 ngọn lửa) và **không** để tên kỹ năng (*Time Leap*) trước giây `00:24`.
- **Tư liệu cần chuẩn bị:**
  - Ảnh full art **Kazran** + icon kỹ năng **Time Leap** (dùng ở Reveal)
  - Badge hiệu ứng phẳng: **`CLEANSE`**, **`ATK ↑ (ALL)`**, **`AOE ATTACK`**, **`CR PUSH (ALL)`**, icon **1 ngọn lửa Soul**
  - Clip animation triệu hồi **Time Leap** (kèm voice & SFX gốc nếu có) cho đoạn Reveal

| Mốc thời gian | Mốc điểm | Visual trên màn hình | Chữ gợi ý (On-screen) | SFX riêng |
| :--- | :---: | :--- | :--- | :--- |
| `00:00 – 00:06` | **400 đ** | Nền tối `#050a14`, **không** hình/bóng nhân vật. Hiện 2 thẻ hiệu ứng đơn giản: **`CLEANSE`** + **`ATK ↑ (ALL)`** | **Manh mối #1:** “Có thể **giải Debuff** và **tăng Attack** cho toàn bộ đồng minh.” | Tích tắc chậm |
| `00:06 – 00:12` | **300 đ** | Nền tối, **không** hình nhân vật. Bật thêm **`AOE ATTACK`** + animation thanh **Combat Readiness** đẩy lên (`CR PUSH ALL`, **không** hiện số `%`) | **Manh mối #2:** “Đồng thời **tấn công toàn bộ kẻ địch** và **đẩy Combat Readiness** cho cả đội.” | *Đinh!* + *Whoosh* |
| `00:12 – 00:18` | **200 đ** | Nền tối, **không** hình nhân vật. Hiện **1 icon ngọn lửa Soul** phát sáng (`USE SOUL`) + công thức **`PARTY TOTAL ATK + TARGET MAX HP → DMG`** | **Manh mối #3:** “**Cần sử dụng Soul** để kích hoạt kỹ năng; sát thương tỉ lệ theo **tổng Attack của cả đội** và **Max HP mục tiêu**.” | *Đinh!* + tiếng bùng lửa Soul |
| `00:18 – 00:24` | **100 đ** | Hé 1 mảnh visual mờ (lưới không-thời gian xanh + chi tiết bàn tay mờ) + ô chữ **`_ _ _ _ _ _`** | **Manh mối #4:** “Gắn liền với **Reingar**, sở hữu sức mạnh **bóp méo thời gian** và đồng hành cùng **Yuna**.” | *Đinh!* + tiếng đồng hồ chạy ngược + tích tắc gấp |
| `00:24 – 00:32` | **ĐÁP ÁN** | Flash **`HẾT GIỜ!`** → Phát **animation *Time Leap*** *(hoặc bung full art Kazran)* → chuyển mượt sang thẻ đáp án **KAZRAN** (`GUARDIAN OF TIME • 40 SOUL • TIME LEAP • HEIR: YUNA`). Lật ô chữ **K A Z R A N** | **ĐÁP ÁN: KAZRAN** — *Guardian of Time • 40 Soul • Skill: Time Leap • Khế ước cùng Yuna (Reingar)* | Tiếng dừng thời gian / SFX *Time Leap* + *Fanfare* + *Ting!* |

---

## Cấu hình JSON sẵn sàng dán vào `server/data/content.json` (`"videoRush"`)

```json
[
  {
    "id": "v1",
    "title": "Tăng Tốc #1: Bí Ẩn Sân Khấu",
    "prompt": "Xem video mở dần 4 manh mối kiểu Olympia và đoán tên Hero nhanh nhất!",
    "revealMode": "VIDEO",
    "videoUrl": "/media/r4-v1-aekarina.mp4",
    "answer": "ae-KARINA",
    "acceptedAnswers": ["ae-karina", "ae karina", "karina", "aekarina"],
    "durationSec": 28,
    "tierPoints": [400, 300, 200, 100],
    "hint": "Gắn liền với biểu tượng tên lửa và nắm đấm!"
  },
  {
    "id": "v2",
    "title": "Tăng Tốc #2: Order of the Sword",
    "prompt": "Xem video mở dần 4 manh mối kiểu Olympia và đoán tên Hero nhanh nhất!",
    "revealMode": "VIDEO",
    "videoUrl": "/media/r4-v2-alexa.mp4",
    "answer": "Alexa",
    "acceptedAnswers": ["alexa", "summer's disciple alexa", "sc alexa", "summer alexa"],
    "durationSec": 28,
    "tierPoints": [400, 300, 200, 100],
    "hint": "Nhân vật trung tâm của sơ đồ quan hệ cùng Iseria, Azimanum, Cermia và Elson!"
  },
  {
    "id": "v3",
    "title": "Tăng Tốc #3: Búp Bê Politia",
    "prompt": "Xem video mở dần 4 manh mối kiểu Olympia và đoán tên Hero nhanh nhất!",
    "revealMode": "VIDEO",
    "videoUrl": "/media/r4-v3-kanna.mp4",
    "answer": "Bomb Model Kanna",
    "acceptedAnswers": ["bomb model kanna", "kanna", "bm kanna"],
    "durationSec": 28,
    "tierPoints": [400, 300, 200, 100],
    "hint": "Nội tại có 2 dạng: Striking Stance và Shelling Stance!"
  },
  {
    "id": "v4",
    "title": "Tăng Tốc #4: Kẻ Du Hành Thời Gian",
    "prompt": "Xem video mở dần 4 manh mối kiểu Olympia và đoán tên nhân vật nhanh nhất!",
    "revealMode": "VIDEO",
    "videoUrl": "/media/r4-v4-kazran.mp4",
    "answer": "Kazran",
    "acceptedAnswers": ["kazran", "guardian kazran", "kazran guardian"],
    "durationSec": 32,
    "tierPoints": [400, 300, 200, 100],
    "hint": "Cần dùng Soul để kích hoạt, gắn liền với sức mạnh bóp méo thời gian và Yuna ở Reingar!"
  }
]
```
