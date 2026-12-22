# KuroHSK — Nền tảng học & luyện Nghe Chép HSK 1–6

Website public: **https://kurohsk.vercel.app**

## Tính năng chính
- **4,757 từ vựng HSK 1–6** (`public/data/hsk1.json` – `hsk6.json`) kèm **9,514 file audio MP3** bản ngữ (từ đơn + câu ví dụ).
- **76 video bài khóa YouTube HSK 3–5** (`public/data/videos.json`), trong đó **71 video đã đồng bộ mốc giây theo từng câu nói tự nhiên** (`public/data/video_segments.json`).
- **Phòng Nghe & Chép chính tả 3 cột**: tự dừng khi hết câu, chấm lỗi trực tiếp xanh/đỏ từng chữ, lưu nháp tự động.
- **Flashcard ẩn Pinyin mặt trước** (Độ khó cần thiết), **Quiz 3 chế độ** (gõ chữ Hán mở khóa câu ví dụ, ôn tổng hợp nhiều bài, đo thời gian giây/câu, hiện đủ 4 đáp án).
- **Ôn tập ngắt quãng SRS Leitner 5 hộp** (20 từ/phiên) + **Xuất/Nhập Backup JSON báo cáo giáo viên**.
- **Đăng nhập bằng Tên tài khoản + Mật khẩu** (không cần email) đồng bộ đám mây qua **Supabase Postgres** (`baohsk_accounts`, `baohsk_sessions`, `baohsk_account_state`).

## Chạy trên máy khác
```bash
git clone <link-repo-cua-ban>
cd kurohsk
npm install
npm run dev
```

*(File `.env` chứa URL & Publishable Key công khai của Supabase đã có sẵn mẫu trong `.env.example` — không cần tải database Supabase về máy, mọi dữ liệu tài khoản và tiến độ nằm sẵn trên Supabase Cloud.)*

## Deploy lên Vercel
```bash
npm run build
cd dist
npx vercel link --project kurohsk --scope khoa-fc57
npx vercel deploy --prod
```
