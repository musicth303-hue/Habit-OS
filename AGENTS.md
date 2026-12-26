# Habit OS v3.2 — AGENTS.md

Ứng dụng web cá nhân Dark RPG theo dõi thói quen (**mobile-first Android**, deploy GitHub Pages với `base: './'`).

## Lệnh chính
- `npm test` — chạy unit test Vitest (`src/engine/__tests__/`)
- `npm run build` — kiểm tra TypeScript (`tsc --noEmit`) + build Vite vào `dist/`
- `npm run dev` — chạy local dev server

## Kiến trúc ngắn gọn
- `src/engine/types.ts` — kiểu dữ liệu khớp 100% key JSON `[STATE]` bản chat cũ.
- `src/engine/rules.ts` — hằng số cân bằng v3.2 (`E_DAY=60`, `G_DAY=24`, `B_DAY=12`, cutoff `03:00`, bảng 1d6 Rương v3.2, Wildcard 15%, Crit 20%, Shop, 10 Huy hiệu, mốc perks Lv.3/5/7/10).
- `src/engine/rulesEngine.ts` — toàn bộ hàm thuần tính điểm (truyền `rng?: () => number` để test cố định). `level_perks.bonus_dmg` chỉ cộng tối đa 1 lần/ngày.
- `src/engine/storage.ts` — `localStorage` (`schemaVersion: 1`, snapshot 1 lượt `UNDO`), Export/Import `[STATE]` giữ nguyên key, validation + Patch AI (`boss.hp = boss.max` khi đổi Boss mới). Không tách thêm `validation.ts`.
- `src/data/seedState.ts` — seed gốc tối 25/12/2026.
- `src/components/` — giao diện Dark RPG 1 cột (`HeaderHUD`, `TodayTab`, `ShopTab`, `BridgeTab`, `Dialogs`, `Toast`).

## Quy tắc bất biến
- Không sửa công thức/chỉ số ngoài spec v3.2 (`Habit_Os_V3_2_Spec-gnp8ht.docx`).
- `public/sw.js` dùng đường dẫn tương đối `./`, đăng ký `updateViaCache: 'none'`, không tự `skipWaiting()` — chỉ chuyển phiên khi người dùng bấm banner cập nhật (flush save trước).
- Mọi thay đổi trong `rulesEngine.ts` / `storage.ts` phải kèm unit test xanh trước khi commit.
