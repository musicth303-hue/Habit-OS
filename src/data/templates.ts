import type { QuestDifficulty } from '../engine/types';

export type QuestTemplateCategory = 'HSG Toán' | 'Tiếng Anh' | 'Thể lực' | 'Kỷ luật chung';

export interface QuestTemplate {
  id: string;
  category: QuestTemplateCategory;
  title: string;
  diff: QuestDifficulty;
}

export const QUEST_TEMPLATE_CATEGORIES: readonly QuestTemplateCategory[] = [
  'HSG Toán',
  'Tiếng Anh',
  'Thể lực',
  'Kỷ luật chung',
] as const;

export const QUEST_TEMPLATES: readonly QuestTemplate[] = [
  // HSG Toán
  {
    id: 'math-1',
    category: 'HSG Toán',
    title: 'Giải 1 bài số học / tổ hợp và ghi lại ý tưởng chính',
    diff: 'Vừa',
  },
  {
    id: 'math-2',
    category: 'HSG Toán',
    title: 'Ôn lại 3 bổ đề hoặc bất đẳng thức quen thuộc',
    diff: 'Dễ',
  },
  {
    id: 'math-3',
    category: 'HSG Toán',
    title: 'Làm trọn 1 đề luyện HSG bấm giờ 60 phút',
    diff: 'Siêu khó',
  },
  {
    id: 'math-4',
    category: 'HSG Toán',
    title: 'Phân tích & sửa lại 2 bài từng sai trong tuần',
    diff: 'Khó',
  },

  // Tiếng Anh
  {
    id: 'en-1',
    category: 'Tiếng Anh',
    title: 'Ôn nhanh 10 từ vựng cũ kèm đặt 2 câu ví dụ',
    diff: 'Dễ',
  },
  {
    id: 'en-2',
    category: 'Tiếng Anh',
    title: 'Đọc 1 bài ngắn Tiếng Anh & tóm tắt 3 ý chính',
    diff: 'Vừa',
  },
  {
    id: 'en-3',
    category: 'Tiếng Anh',
    title: 'Nghe 1 đoạn podcast / video 10 phút và ghi 5 cụm từ hay',
    diff: 'Khó',
  },

  // Thể lực
  {
    id: 'fit-1',
    category: 'Thể lực',
    title: 'Giãn cơ 10 phút trước khi ngủ',
    diff: 'Dễ',
  },
  {
    id: 'fit-2',
    category: 'Thể lực',
    title: 'Hoàn thành 3 hiệp chống đẩy + plank + squat',
    diff: 'Vừa',
  },
  {
    id: 'fit-3',
    category: 'Thể lực',
    title: 'Chạy bộ / đi bộ nhanh 3 km ngoài trời',
    diff: 'Khó',
  },

  // Kỷ luật chung
  {
    id: 'disc-1',
    category: 'Kỷ luật chung',
    title: 'Dọn gọn bàn học & cất điện thoại ra xa trước giờ học',
    diff: 'Dễ',
  },
  {
    id: 'disc-2',
    category: 'Kỷ luật chung',
    title: 'Hoàn thành 1 phiên Deep Work 45 phút không mạng xã hội',
    diff: 'Vừa',
  },
  {
    id: 'disc-3',
    category: 'Kỷ luật chung',
    title: 'Tổng kết lỗi sai cả tuần & chỉnh 1 yếu tố môi trường',
    diff: 'Khó',
  },
  {
    id: 'disc-4',
    category: 'Kỷ luật chung',
    title: 'Giữ ngày không lướt mạng xã hội giải trí trước 21:30',
    diff: 'Siêu khó',
  },
] as const;

export const NOTE_REASON_PRESETS: readonly string[] = [
  'Mệt / thiếu ngủ',
  'Bận đột xuất',
  'Lệch lịch học',
  'Mất tập trung',
  'Chưa chuẩn bị sẵn',
  'Quên check-in',
] as const;

export const DAY_TOKENS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
