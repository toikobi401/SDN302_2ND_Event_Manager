# Vé vào cửa (QR + mã) và Ban tổ chức sự kiện — thiết kế

Ngày 15/12/2026. Người đề xuất: chủ dự án (TV3). Nguồn quy tắc hiện hành: `docs/quy-tac-nghiep-vu.md`; các BR mới ở đây sẽ được chép vào đó khi triển khai.

## 1. Mục đích

Hiện chưa có cách chứng minh một người **đã đăng ký** khi họ tới cửa lúc sự kiện bắt đầu. Cần:

1. Sau khi đăng ký, người tham gia có **vé**: mã QR và một chuỗi mã ngắn.
2. Ở cửa, **người soát vé** quét QR hoặc nhập chuỗi mã để đối chiếu, rồi đánh dấu đã vào.
3. Người soát vé là **ban tổ chức** của sự kiện. Người tạo sự kiện thêm user khác vào ban tổ chức.

Đây là tính năng ngoài đề gốc, chủ dự án quyết định thêm.

## 2. Mục tiêu / không làm / tránh

**Mục tiêu**
- Mỗi lượt đăng ký sự kiện **trực tiếp** có một mã vé duy nhất và QR tương ứng, người tham gia xem lại được bất cứ lúc nào.
- Người tạo và thành viên ban tổ chức soát vé được trên điện thoại (quét bằng camera có sẵn) hoặc trên máy tính (nhập mã).
- Mỗi vé chỉ vào cửa được **một lần**; soát lại báo rõ đã dùng lúc nào, ai soát.

**Không làm**
- Vé cho sự kiện online (không có cửa).
- Quét QR bằng camera **bên trong** web (cách B đã loại).
- In vé PDF, gửi vé qua email.
- Phân quyền ban tổ chức nhiều cấp.

**Tránh (dù chạy được vẫn coi là hỏng)**
- Người ngoài ban tổ chức xem được SĐT/ghi chú hoặc soát vé.
- Một vé vào cửa được hai lần, hoặc vé của sự kiện này dùng cho sự kiện khác.
- Đoán được mã vé của người khác (mã phải ngẫu nhiên, không suy ra từ id).

## 3. Ràng buộc

- Theo `AGENTS.md`: Express 5 (không try/catch trong handler), lỗi `{ message }` tiếng Việt, quyền kiểm ở backend, sửa bằng `doc.set()+save()`.
- **Thêm một package** backend: `qrcode` (tạo ảnh QR). Phải báo nhóm (AGENTS.md). Frontend không cần package mới. **[chủ dự án chốt 15/12/2026: QR tạo ở backend]**
- Thời gian so theo giờ server (BR-29).
- Không phá dữ liệu cũ: lượt đăng ký cũ chưa có mã vé thì được cấp mã khi cần (xem 6.2).

## 4. Các cách đã cân nhắc

| Cách | Mô tả | Đánh đổi |
|---|---|---|
| **A (đã chọn)** | QR chứa **đường link soát vé** của sự kiện; người soát quét bằng app camera của điện thoại → mở trang soát vé đã đăng nhập → bấm xác nhận. Kèm ô nhập mã tay. | 1 package (`qrcode`). Không cần quyền camera trong web. Điện thoại người soát phải mở được web; lúc demo một máy thì dùng nhập tay. |
| B | Quét QR ngay trong trang soát vé bằng webcam/camera | Thêm package quét; camera chỉ chạy trên localhost/HTTPS, điện thoại qua LAN `http` không quét được. |
| C | QR chỉ để hiển thị, luôn nhập mã tay | Ít việc nhất nhưng QR vô dụng, không đúng ý. |

## 5. Quy tắc nghiệp vụ mới (đánh mã tiếp theo BR-51)

- **BR-52 — Ban tổ chức sự kiện.** **[chốt 15/12/2026]**
  - Mỗi sự kiện có danh sách thành viên ban tổ chức (không gồm người tạo).
  - **Chỉ người tạo sự kiện** thêm/bớt thành viên. **Admin không thêm/bớt** (admin chỉ quản lý chung sự kiện và tài khoản).
  - Thêm bằng **email** của tài khoản. Không thêm được: chính người tạo, tài khoản admin, tài khoản đang bị khoá, người đã có trong ban, người **đã đăng ký** sự kiện đó. **[đề xuất của mình]**
  - Thành viên ban tổ chức **không đăng ký tham gia** sự kiện đó (mở rộng BR-31). **[đề xuất của mình]**
  - Thành viên được: **soát vé** (BR-54) và **xem danh sách người tham gia kèm SĐT, ghi chú** (mở rộng BR-37). **Không** được sửa, xoá, đóng đăng ký, hay thêm/bớt thành viên.
  - Bị khoá hoặc bị xoá tài khoản thì tự mất quyền (xoá tài khoản: gỡ khỏi mọi ban tổ chức, mở rộng BR-44).
- **BR-53 — Vé.** **[chốt 15/12/2026]**
  - Chỉ sự kiện **trực tiếp** (`offline`) có vé.
  - Mỗi lượt đăng ký có một **mã vé** ngẫu nhiên: 8 ký tự từ bảng chữ số không gây nhầm (bỏ `0 O 1 I L`), hiển thị dạng `XXXX-XXXX`; nhập không phân biệt hoa thường, bỏ qua dấu gạch và khoảng trắng. Duy nhất trên toàn hệ thống. **[đề xuất của mình về định dạng]**
  - QR mã hoá đường link `<địa chỉ web>/events/<id>/checkin?code=<mã>`.
  - Chỉ chủ vé thấy vé của mình (trang Đã đăng ký, trang xác nhận đăng ký, trang Chi tiết). Người tổ chức **không** thấy mã vé trong danh sách (tránh lộ để người khác dùng).
  - Huỷ đăng ký thì vé mất hiệu lực; đăng ký lại có mã mới.
- **BR-54 — Soát vé.** **[đề xuất 15/12/2026, chủ dự án chưa phản đối]**
  - Người soát: **người tạo** và **thành viên ban tổ chức**. Admin **không** soát vé.
  - Chỉ trong khung **từ 60 phút trước giờ bắt đầu tới giờ kết thúc**. Ngoài khung → 400 `Chưa tới giờ soát vé` / `Sự kiện đã kết thúc`.
  - Mã không thuộc sự kiện này → 404 `Vé không hợp lệ cho sự kiện này` (không tiết lộ vé thuộc sự kiện nào).
  - Vé đã vào → 409 `Vé đã dùng lúc HH:mm, người soát: <tên>`. Mỗi vé vào một lần.
  - Thành công: ghi `checkedInAt`, `checkedInBy`.
- **BR-55 — Sau khi đã vào cửa** không huỷ đăng ký được nữa (dù BR-35 vẫn cho huỷ tới giờ bắt đầu, vì soát vé có thể mở trước 60 phút). **[đề xuất của mình]**
- **Sửa BR-37:** SĐT và ghi chú xem được bởi người tạo, **thành viên ban tổ chức** và admin. Admin vẫn xem danh sách và số người đã vào (quản lý chung) nhưng không soát vé.

## 6. Thiết kế kỹ thuật

### 6.1 Dữ liệu

- `Event.organizers: [ObjectId<User>]` (mặc định `[]`). Lý do: danh sách nhỏ, luôn đọc cùng sự kiện, kiểm quyền một truy vấn. **[đề xuất của mình]**
- `Registration` thêm:
  - `ticketCode: String` (8 ký tự chuẩn hoá, không gạch), index **unique, partial** (`ticketCode` tồn tại);
  - `qrPath: String` — đường dẫn ảnh QR `/qrs/<event-id>/<tên ngẫu nhiên 128 bit>.png` (không dùng mã vé làm tên file: `/qrs` công khai, dùng mã vé sẽ cho dò ra mã; mã vé vẫn 8 ký tự). Ảnh nằm ở `backend/qrs/<event-id>/` (gitignore), phục vụ tĩnh ở `/qrs`, giống ảnh bìa: file trên đĩa, DB chỉ lưu đường dẫn. **[chủ dự án chốt]**
  - Ảnh thiếu (máy mới, dữ liệu mẫu) thì tạo lại lúc đọc vé. Huỷ đăng ký → xoá ảnh; xoá sự kiện → xoá cả thư mục `qrs/<event-id>`.
  - `checkedInAt: Date | null`, `checkedInBy: ObjectId<User> | null`.
- Sinh mã bằng `crypto.randomInt` trên bảng 31 ký tự; trùng (rất hiếm) thì sinh lại.

### 6.2 API (backend)

| Method | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/api/events/:id/organizers` | người tạo, thành viên, admin | `[{ _id, name, email }]` |
| POST | `/api/events/:id/organizers` `{ email }` | **người tạo** | BR-52; trả danh sách mới |
| DELETE | `/api/events/:id/organizers/:userId` | **người tạo** | |
| GET | `/api/registrations/mine` *(đã có)* | chủ vé | `registration` thêm `ticketCode`, `checkedInAt` (chỉ sự kiện offline). Lượt đăng ký chưa có mã (dữ liệu cũ, hoặc sự kiện đổi từ online sang offline) thì sinh mã lúc đọc. **[đề xuất của mình: không thêm endpoint riêng]** |
| GET | `/api/events/:id/checkin/:code` | người tạo, thành viên | **xem trước**: tên, email, ghế, đã vào chưa; không ghi gì |
| POST | `/api/events/:id/checkin` `{ code }` | người tạo, thành viên | **xác nhận vào cửa**; ghi nguyên tử (`findOneAndUpdate` với `checkedInAt: null`) để 2 người soát cùng lúc không cùng thành công |
| GET | `/api/events/:id/participants` *(đã có)* | thêm thành viên ban tổ chức | thêm cột `checkedInAt`; tổng số đã vào |

- `toEventJSON` thêm `isOrganizer` (người xem là thành viên ban tổ chức) để frontend hiện nút đúng. Người khác không thấy danh sách `organizers`.
- `/events/mine` (Lịch của tôi) gồm cả sự kiện mình **trong ban tổ chức**. **[đề xuất của mình]**
- Đăng ký (`register`) cấp `ticketCode` ngay khi tạo lượt (sự kiện offline).

### 6.3 Giao diện (frontend)

Thiết kế trên **canvas trước**, rồi mới code (cách làm của dự án).

- **Vé của tôi** — trong trang *Đã đăng ký* và màn hình *Đăng ký thành công*: ảnh QR (lấy từ `qrPath` của backend) + mã `XXXX-XXXX` cỡ chữ mono lớn + trạng thái `Chưa vào` / `Đã vào lúc …`. Sự kiện online không hiện vé.
- **Ban tổ chức** — trên trang *Người tham gia*, khối mới (chỉ người tạo thấy nút thêm/bớt): ô nhập email + danh sách thành viên.
- **Soát vé** — trang mới `/events/:id/checkin` (người tạo, thành viên):
  - Ô nhập mã + nút Kiểm tra → khung kết quả (hợp lệ / đã dùng / không hợp lệ / ngoài giờ) + nút **Xác nhận vào cửa**.
  - Mở từ QR (`?code=` có sẵn) thì tự kiểm tra ngay, chỉ còn bấm xác nhận.
  - Đếm `đã vào / đã đăng ký`.
  - Chưa đăng nhập thì chuyển tới Đăng nhập rồi quay lại đúng link (giống BR-02 hiện có).
- **Người tham gia** — thêm cột *Vào cửa* (giờ hoặc `—`) và nút *Soát vé* dẫn tới trang trên.
- **Lịch của tôi** (BR-40) — thêm một dòng cho thành viên ban tổ chức: nhãn `BAN TỔ CHỨC` và nút *Người tham gia (n)* · *Soát vé*; không có Sửa/Xoá. **[đề xuất của mình]**
- Nút/nhãn theo `docs/DESIGN.md` (chữ in hoa nhỏ, không badge pill).

```
Soát vé · Workshop ReactJS cơ bản          2 đã đăng ký · 1 đã vào
[ Mã vé: K7Q4-MX9P            ] [Kiểm tra]
┌──────────────────────────────────────────────┐
│ ✓ VÉ HỢP LỆ   User 03 · user03@example.com    │
│ Ghế 2 · chưa vào             [Xác nhận vào cửa]│
└──────────────────────────────────────────────┘
```

### 6.4 Dữ liệu mẫu

- Cấp `ticketCode` cho mọi lượt đăng ký của sự kiện offline trong `registrations.json`.
- Thêm 1 thành viên ban tổ chức cho một sự kiện (ví dụ User 03 trong ban của *Workshop ReactJS cơ bản* — cần bỏ lượt đăng ký của User 03 ở sự kiện đó hoặc chọn người khác cho khỏi trái BR-52).
- Một lượt đăng ký đã vào cửa cho sự kiện đã kết thúc để thấy cột *Vào cửa*.

### 6.5 Kiểm thử

- Backend (`node:test`): quyền thêm/bớt ban tổ chức (người tạo được, admin/thành viên/người khác 403); điều kiện thêm (khoá, admin, đã đăng ký → 400); soát vé ngoài giờ 400, sai sự kiện 404, dùng lại 409, hai lần soát song song chỉ một thành công; thành viên xem được SĐT; admin không soát vé; vé chỉ chủ vé xem; huỷ sau khi đã vào → 400.
- Frontend: hàm chuẩn hoá mã vé (bỏ gạch, khoảng trắng, hoa thường).
- Bằng tay/e2e: quét QR bằng điện thoại (khi có máy cùng mạng), nhập tay trên máy tính.

## 7. Ai làm, file nào

Đụng file của nhiều người: `models/Event.js`, `eventController`/`routes/events.js` (TV2), `Registration`/`registrationController`/trang Người tham gia, Đã đăng ký (TV3), trang Chi tiết, middleware (TV1), `userService` xoá tài khoản (TV1, BR-44). Ghi rõ trong PR và báo nhóm trước khi cài `qrcode`.

## 8. Các quyết định nhỏ đã tự chốt khi rà bản thiết kế

- Vé trả về qua `/registrations/mine`, không thêm endpoint riêng (6.2).
- Lượt đăng ký thiếu mã thì sinh lúc đọc, nên đổi online↔offline sau khi đăng ký không làm hỏng vé (6.2).
- Thành viên ban tổ chức có dòng nút riêng ở Lịch của tôi (6.3).

## 9. Để lại cho người làm

- Tên component, cách chia file controller (ví dụ `organizerController.js`, `checkinController.js`).
- Cách hiển thị thông báo kết quả soát vé (màu, âm thanh không cần).
- Thứ tự cột trong bảng Người tham gia.
