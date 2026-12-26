# Roadmap — Habit OS v3.2

## Đợt 1 — MVP Lõi + AI Bridge
- [x] Khởi tạo React + TypeScript + Vite (`base: './'`) + Tailwind CSS v4 + Vitest
- [x] `AGENTS.md`, `docs/roadmap.md`, design doc & implementation plan
- [x] `manifest.webmanifest` gọn + icon SVG (không kèm `sw.js`)
- [x] Tầng luật & dữ liệu thuần (`types.ts`, `rules.ts`, `rulesEngine.ts`, `seedState.ts`)
- [x] Unit test TDD đầy đủ cho `rulesEngine.ts` (`W_d=6`, `W_d=5`, Perfect 3 ngày, 2 lớp `GRACE` + Shield, tràn Shield, `bonus_dmg` 1 lần/ngày, `KO`, rollover nhiều level, Boss/Quest, `PAUSE`, cutoff `03:00`, `Catch-up Gap Detection`)
- [x] Lưu trữ `src/engine/storage.ts` (`schemaVersion: 1`, 1 lượt `UNDO`, Export/Import `[STATE]` tương thích key cũ, validation & Nhập gói AI Patch Boss/Quest reset `boss.hp = boss.max`)
- [x] Giao diện mobile-first Dark RPG: Header HUD + 3 tab (`Hôm nay`, `Shop`, `Cầu nối`) + `<dialog>` SOS / Rương 1d6 / Pause / Reset / Catch-up Gap Detection
- [x] Build + Unit test xanh, commit & push lên nhánh `main`

## Đợt 2 — Mở rộng & PWA nâng cao
- [x] GitHub Actions deploy tự động (`./dist`) lên GitHub Pages (`.github/workflows/deploy.yml`)
- [x] Service Worker `sw.js` chuẩn (`updateViaCache: 'none'`, không tự `skipWaiting()`, thông báo cập nhật thủ công)
- [x] Heatmap & biểu đồ tiến độ tuần/tháng
- [x] Kho mẫu Boss Quest theo chủ đề học tập & thể lực
- [x] Ghi chú lý do `NHỎ` / `MISS` phục vụ báo cáo `WEEKLY/EVOLVE`
- [x] Màn hình CRUD thêm/sửa/xoá thói quen & phần thưởng Shop đời thực
