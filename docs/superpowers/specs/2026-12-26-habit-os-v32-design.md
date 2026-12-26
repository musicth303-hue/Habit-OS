# Habit OS v3.2 — Design Doc (Đợt 1: MVP Lõi + AI Bridge)

- **Ngày:** 26/12/2026
- **Trạng thái:** Đã duyệt (kèm 4 điều chỉnh của người dùng)
- **Mục tiêu deploy:** GitHub Pages với `base: './'`, chạy mobile-first trên trình duyệt Android.
- **Tài liệu gốc:** `Habit_Os_V3_2_Spec-gnp8ht.docx` (bản spec v3.2).

## 1. Mục tiêu & Ranh giới

### Trong phạm vi Đợt 1
1. Khởi tạo dự án React + TypeScript + Vite (`base: './'`) + Tailwind CSS v4 + Vitest, kèm `AGENTS.md`, `docs/roadmap.md`, `manifest.webmanifest` tối giản (**không** tạo `sw.js` ở Đợt 1).
2. Tách tầng luật & dữ liệu thuần TypeScript:
   - `src/engine/rules.ts`: tập trung hằng số cân bằng v3.2, bảng EXP/perks Lv.1–15+, 10 huy hiệu, bảng 1d6 Rương Bí Ấn **bản v3.2**, Wildcard 15% (chia đều 5% × 3 sự kiện), Crit 20%, Boss Quests, Shop vật phẩm game.
   - `src/engine/rulesEngine.ts`: toàn bộ hàm thuần (`rng?: () => number` mặc định `Math.random`) cho `round_half_up` + bù lệch vào món trọng số cao nhất có mặt, check-in `OK`/`NHỎ`/`MISS`/`PENDING`, Perfect Day (+20 EXP, +12G, hồi +10 HP khi `perfect_streak == 3` rồi reset `0`), 2 lớp `GRACE` + Shield + tràn Shield (+25G, +10 HP), `PAUSE` (tối đa 7 ngày/tháng), `KO` (`hp <= 0`), rollover nhiều level, Boss tuần (`active_days * 10`, không dồn dmg dư, hạ boss +30 EXP/+50G/+1 Rương Bí Ẩn, phản công -10 HP cuối Chủ nhật có thể đỡ bằng Khiên), Boss Quests (`Dễ`/`Vừa`/`Khó`/`Siêu khó`, trần phạt `-15 HP/ngày`), Shop (game items + đời thực), và `Catch-up Gap Detection` (`today_eff - last_date > 1`).
   - `src/engine/storage.ts`: lưu trữ `localStorage` kèm `schemaVersion: 1`, snapshot `UNDO` đúng 1 lượt thao tác gần nhất, Export/Import `[STATE]` JSON tương thích 100% key bản chat cũ, và **validation + Nhập gói AI (Patch Boss/Quest)** ngay trong cùng file (không tách `validation.ts` riêng).
   - `src/data/seedState.ts`: trạng thái chốt tối 25/12/2026 đúng nguyên văn spec (`lv=3, xp=259, xp_next=300, hp=100, hp_max=100, gold=371, streak=6, best_streak=6, perfect_streak=0, perfect_total=5, grace_active=false, shields=1, shields_max=2`, 3 thói quen Sprint 1, Boss tuần `Bóng Ma Lười Biếng`, 2 huy hiệu, 3 phần thưởng Shop đời thực, `week_log` 21–25/12/2026).
3. Giao diện Mobile-first Dark RPG 1 cột dễ bấm bằng 1 tay:
   - Header gọn trên cùng: Level + danh hiệu, thanh EXP, HP, Gold, Khiên, Streak, Boss tuần (HP/max + trạng thái đã hạ).
   - Thanh điều hướng 3 tab:
     - `Hôm nay`: banner Wildcard / Pause (nếu có), nút `UNDO` 1 lượt, danh sách thói quen có lịch chạy hôm nay (`OK` / `NHỎ` / `MISS` / `SOS` xem gợi ý 2 phút & If-Then), khu vực Boss Quests (`DONE` / `MISS`), nút chốt ngày (hoặc tự chốt khi đủ `S_d`).
     - `Shop`: 3 vật phẩm game (`Bình Máu` 40G, `Khiên Dự Phòng` 100G, `Rương Ngẫu Nhiên` 60G kèm popup tung xúc xắc 1d6) và 3 phần thưởng đời thực (100G / 300G / 800G).
     - `Cầu nối` (AI Bridge):
       - Nút **Copy Boss Quest → Google Tasks** (prompt chuẩn dặn Gemini chỉ gắn ngày đến hạn, **không** gắn giờ cố định).
       - Nút **Copy Báo cáo Tuần (WEEKLY/EVOLVE)** (tóm tắt chỉ số + `week_log` + JSON `[STATE]` nén).
       - **Nhập gói AI (Patch Boss/Quest)**: ô dán JSON `{ boss?: { name, max }, boss_quests?: [...] }` có kiểm tra kiểu dữ liệu; khi đổi sang Boss tuần mới **bắt buộc đặt `boss.hp = boss.max`**, tuyệt đối không ghi đè EXP/Gold/HP/Khiên/Streak.
       - **Export / Import `[STATE]` JSON** và **Khởi tạo lại Seed 25/12/2026** (có hộp xác nhận `<dialog>`).
   - Hộp thoại **Catch-up Gap Detection**: khi `today_eff - last_date > 1`, liệt kê các ngày trống có lịch chạy để người dùng tự chọn `OK` / `NHỎ` / `PAUSE` / `MISS` cho từng ngày rồi áp dụng — không tự trừ HP oan.

### Không làm ở Đợt 1 (để dành Đợt 2)
- `sw.js` Service Worker nâng cao (`updateViaCache: 'none'`, không tự `skipWaiting()`).
- Heatmap / biểu đồ thống kê.
- Kho mẫu Boss Quest.
- Ghi chú lý do `NHỎ`/`MISS`.
- Màn hình CRUD sửa thói quen / Shop.

## 2. Phương án kiến trúc
- **Đã chọn:** React + TypeScript + Vite (`base: './'`) + Tailwind CSS + Vitest, state quản lý bằng React hook (`useState` + persistence `localStorage` qua `src/engine/storage.ts`), toàn bộ tính toán nằm trong hàm thuần `src/engine/rulesEngine.ts`.
- **Lý do loại phương án khác:**
  - *Single-file vanilla HTML:* khó viết unit test TDD tách biệt cho `rulesEngine` và khó mở rộng sang Đợt 2.
  - *Backend / IndexedDB / Zustand:* `[STATE]` chỉ vài KB JSON; `localStorage` đơn giản, tức thì, offline và khớp 100% cơ chế copy/paste bản chat cũ.

## 3. Bốn quyết định chốt bổ sung từ người dùng
1. **Bỏ `sw.js` ở Đợt 1:** chỉ giữ `manifest.webmanifest` gọn (+ favicon SVG) để Đợt 2 làm Service Worker chuẩn một lần (`updateViaCache: 'none'`, không tự `skipWaiting()`).
2. **Patch AI đổi Boss mới:** khi payload có `boss`, validate `name` (chuỗi không rỗng) và `max` (số nguyên dương), đặt `boss.hp = boss.max`, giữ nguyên `boss.cleared` và cập nhật `boss.week_start = state.today` (tránh Boss mới thừa hưởng `hp: 0` của Boss cũ).
3. **`bonus_dmg` tối đa 1 lần/ngày & `Catch-up Gap Detection`:**
   - Theo dõi bằng cờ nội bộ trong `today_log` (hoặc kiểm tra đã áp `bonus_dmg` trong ngày chưa) để đảm bảo `level_perks.bonus_dmg` chỉ cộng **đúng 1 lần/ngày** khi có ít nhất 1 thói quen đạt `OK`/`NHỎ`, tuyệt đối không cộng trùng khi check-in món thứ 2.
   - Khi chuyển ngày mới:
     - `diff === 0`: giữ nguyên `today_log`.
     - `diff === 1`: tự sang ngày mới (`PENDING` cho các món có lịch hôm nay, lưu giữ `week_log` ngày cũ, reset cờ `bonus_dmg` ngày mới). Nếu ngày cũ là Chủ nhật và Boss còn `hp > 0`, áp dụng đòn phản công `-10 HP` (có thể đỡ bằng Khiên hoặc Bùa Đỡ Đòn).
     - `diff > 1`: trả về danh sách `gapDates` và mở hộp thoại **Catch-up Gap Detection** để người dùng gán nhanh từng ngày trước khi trừ HP.
4. **Gộp storage & validation:** chỉ tạo `src/engine/storage.ts`, không tách thêm `validation.ts`.

## 4. Ràng buộc chính xác v3.2 (không được lệch)
- Cutoff `03:00` (trước 03:00 tính là ngày hôm qua).
- `E_DAY=60`, `G_DAY=24`, `B_DAY=12`, `MAX_HABIT_HP_PENALTY=15`, `MAX_QUEST_HP_PENALTY=15`.
- `round_half_up` + bù lệch phần chênh vào món có `weight` cao nhất trong `S_d` (với `W_d=6, w=3, MISS` bù từ `8` về `7` HP; tổng `7+5+3=15`).
- Rollover `while (xp >= lv * 100)`: hồi đầy `hp = hp_max`, thưởng `+30G` (hoặc `+50G` từ `Lv.10`), mốc perks `Lv.3` (`bonus_dmg=2`), `Lv.5` (`shields_max=3`), `Lv.7` (`hp_max=120`), `Lv.10` (`bonus_dmg=4`, `lvl_gold=50`).
- `KO` (`hp <= 0`): `lv = max(1, lv - 1)`, `xp = 0`, `xp_next = lv * 100`, `gold = 0`, `hp = hp_max`, `grace_active = false`, `perfect_streak = 0`.
- Bảng 1d6 Rương Bí Ấn v3.2: `1=+15G`, `2=+15 EXP`, `3=Bùa Đỡ Đòn`, `4=+10 HP (hoặc +10G nếu đầy)`, `5=Thẻ x2 Vàng`, `6=+1 Khiên (hoặc +40G nếu đầy)`.
- Wildcard `15%` (`5%` mỗi sự kiện): `Ngày Đỏ Lửa` (x2 Boss dmg), `Cơn Mưa Vàng` (+50% Gold), `Boss Cuồng Nộ` (Quest khó hơn, Rương x2).
- Crit `20%` trên `OK`: ngẫu nhiên `x1.5 Gold` hoặc `x1.5 Boss dmg`.
- Tương thích 100% key JSON `[STATE]` của bản chat cũ (chỉ đặt `schemaVersion` ở wrapper `localStorage` bên ngoài `[STATE]`).

## 5. Phần mở để trình triển khai quyết định
- Cách đặt cờ chống cộng trùng `bonus_dmg`: lưu field nội bộ tuỳ chọn hoặc kiểm tra từ `today_log` / `day_meta` trong wrapper lưu trữ (nhưng khi Export `[STATE]` vẫn sạch, đúng key spec).
- Thiết kế màu sắc Dark RPG (nền slate/obsidian tối, điểm nhấn amber/gold cho EXP/Gold, emerald cho OK/hồi máu, rose cho HP/MISS, violet cho Boss/Wildcard), độ tương phản đạt WCAG AA, vùng bấm tối thiểu 44px cho điện thoại Android.
