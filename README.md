# Event Manager

Web quản lý sự kiện và lịch trình — bài tập nhóm SDN302.
Express + MongoDB (mongoose) · React + React-Bootstrap · JWT.

Phân công: [docs/phan-cong-nghiep-vu.md](docs/phan-cong-nghiep-vu.md)

## Chạy dự án

Cần Node 20+ và một MongoDB (cài máy hoặc Atlas).

```bash
# Backend
cd backend
npm install
cp .env.example .env     # sửa MONGO_URI, JWT_SECRET
npm run seed             # tạo admin theo ADMIN_EMAIL / ADMIN_PASSWORD
npm start                # http://localhost:5000

# Frontend (terminal khác)
cd frontend
npm install
npm start                # http://localhost:3000, gọi /api qua proxy sang :5000
```

## Test

```bash
cd backend && npm test             # dùng MongoDB tạm trong bộ nhớ, lần đầu tải ~100MB
cd frontend && npm test
```
