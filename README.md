# Outlawyer's Winter Duo (27.12) 🎄

Web game tương tác thời gian thực dành cho sự kiện Giáng Sinh 1 ngày của server Discord **otulowyet** (chủ đề **Epic Seven × Giáng Sinh**, quy mô ~30 người = 15 cặp đôi).

## Tính năng chính
- **Ở chung 1 phòng Voice Discord:** Không cần tách 15 kênh voice nhỏ! Các vòng cần giữ bí mật gợi ý đã có **Chat Mật nội bộ từng cặp** ngay trên web.
- **Không loại ai cả giải (Full-Event Participation):** Tất cả các cặp đều chơi xuyên suốt tới Vòng 8 (chỉ riêng Vòng 7 là sinh tồn 1 mạng theo từng chủ đề để tranh thưởng Top 1/2/3).
- **Các vòng chơi:**
  1. **Vòng 1 — Chạy Ô Đáp Án (Quiz):** Chạy vào ô A/B/C/D để ghi điểm cùng đồng đội.
  2. **Vòng 2 — Vượt Chướng Ngại Vật Olympia:** Partner A chỉ thấy gợi ý A, Partner B chỉ thấy gợi ý B, màn hình chiếu `/stage` không lộ gợi ý nào! Nhắn **Chat Cặp Đôi** để giải rồi **bấm chuông giải từ khóa chính**.
  3. **Vòng 3 — Đại Chiến Địa Hình (`🔥 Covenant` vs `❄️ Moonlight`):** Chia 2 phe cân bằng kiểu Snake Draft → tô địa hình liên tục 75 giây.
  4. **Vòng 4 — Tăng Tốc Splash / Video:** Ảnh lộ dần theo thời gian, chốt sớm ăn điểm cao.
  5. **Vòng 5 — Bom Quà Giáng Sinh:** Giải nhanh để chuyền bom sang đội khác.
  6. **Vòng 6 — Bàn Tiệc Tham Lam:** 4 hiệp đấu trí chọn **Ăn Chắc**, **Ăn Tham** chia nồi, hay **Phá Đám** nổ tiệc.
  7. **Vòng 7 — Vòng Tròn Sinh Tồn:** Xoay vòng 12 giây kể tên tướng Epic Seven đúng chủ đề (1 mạng duy nhất; thưởng Top 1/2/3: `+300 / +150 / +75 SS`).
  8. **Vòng 8 — Về Đích: Khắc Ấn Soulburn:** Mỗi cặp lần lượt lên sàn chọn gói 3 câu (`200 / 400 / 600 SS`) và dùng 1 lần **Soulburn** trước khi mở câu (Đúng `+200%`, Sai `-50%` điểm gói; đội chính sai có thể mở Cướp Điểm 5s: `+50% / -50%`).
  9. **Chung Kết — Hộp Quà Split or Steal:** Cặp đôi Vô Địch có 60 giây tranh luận trước toàn server để bí mật chọn **SPLIT (Chia đôi)** hoặc **STEAL (Cướp hết)** trong khi khán giả cổ vũ trực tiếp!
- **Ghép cặp kết hợp (Hybrid Pairing):** Ai có cặp tự tạo/vào chung; ai đi lẻ vào bể **Covenant Summon** để MC bấm quay ghép ngẫu nhiên ngay trên màn hình chiếu.
- **Chỉnh sửa câu hỏi cực dễ:** Tất cả câu hỏi nằm trong `server/data/content.json`, sửa xong bấm **Reload JSON** ngay trên `/host` không cần tắt server.
- **Chống rớt mạng:** Tự lưu phiên người chơi & snapshot điểm (`server/data/state-snapshot.json`).
- **Tích hợp Discord Webhook (tùy chọn):** Bắn bảng xếp hạng trực tiếp vào kênh text Discord từ `/host`.

---

## Cách chạy trên máy (Local)

```bash
# 1. Cài đặt toàn bộ gói
npm run install:all

# 2. Chạy chế độ phát triển (dev)
npm run dev
# Frontend: http://localhost:5173
# Backend:  http://localhost:3001
```

Hoặc build & chạy bản production (chỉ cần **1 cổng 3001**):

```bash
npm run build
npm start
# Mở http://localhost:3001
```

Kiểm thử tự động end-to-end:

```bash
npm run verify
```

---

## Đường dẫn quan trọng
- **`/`** — Trang chủ chọn vai trò & nhập nhanh mã phòng
- **`/play`** — Dành cho người chơi (tối ưu cả điện thoại & PC)
- **`/stage`** — Màn hình chiếu 16:9 để Host **Share Screen lên Discord Voice** *(bấm nút **"Bật Âm Thanh"** ở góc phải trên sau khi mở tab và tích "Share tab audio" trong Discord)*
- **`/host`** — Bảng điều khiển MC *(mã PIN mặc định: **`2712`**, có thể đổi bằng biến môi trường `HOST_PIN`)*

---

## Cách cho 30 người trên Discord vào chơi miễn phí

### Cách 1: Cloudflare Tunnel (Nhanh nhất, \$0, chạy từ máy Host)
1. Chạy `npm run build` rồi `npm start`.
2. Mở terminal khác và chạy:
   ```bash
   cloudflared tunnel --url http://localhost:3001
   ```
3. Copy đường link `https://xxxx.trycloudflare.com` gửi vào kênh Discord `otulowyet` kèm mã phòng **`OTLYCHRISTMAS`**!

### Cách 2: Deploy lên Render / Railway
- Build command: `npm run install:all && npm run build`
- Start command: `npm start`
- Biến môi trường tùy chọn: `HOST_PIN=ma_pin_cua_ban`
