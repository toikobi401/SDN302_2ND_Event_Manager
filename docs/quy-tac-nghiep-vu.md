# Event Manager — Quy tắc nghiệp vụ

Cập nhật: 14/12/2026 · Nguồn sự thật về nghiệp vụ của dự án.

**Khi tài liệu khác mâu thuẫn với file này, làm theo file này.** Các tài liệu viết trước còn chỗ lỗi thời (xem [mục 10](#10-tài-liệu-cũ-còn-lệch)).

Ký hiệu:
- **[chốt]** = người dùng đã quyết.
- **[đề xuất]** = Claude đề xuất, chưa được xác nhận riêng. Có thể đổi; báo nhóm trước khi đổi.

---

## 1. Vai trò

| Vai trò | Là ai | Làm được |
|---|---|---|
| **Khách** | Chưa đăng nhập | Xem trang *Sự kiện đang mở đăng ký* và trang *Chi tiết sự kiện*. Đăng nhập, đăng ký tài khoản. **[chốt]** |
| **User** | Tài khoản thường | Tạo/sửa/xoá sự kiện của mình (tối đa 3), đăng ký tham gia sự kiện của người khác, xem lịch, sửa hồ sơ. **[chốt]** |
| **Admin** | Quản trị hệ thống | Quản lý mọi sự kiện và mọi tài khoản. Không đăng ký tham gia sự kiện. **[đề xuất]** |

Mọi trang khác ngoài hai trang công khai đều cần đăng nhập. Khách bấm "Đăng ký" sẽ được chuyển sang đăng nhập rồi quay lại trang cũ. **[chốt]**

## 2. Tài khoản & đăng nhập

1. **Đăng ký tài khoản** **[chốt]**
   - Nhập họ tên, email, mật khẩu.
   - Tài khoản mới **luôn** có role `user`, kể cả khi body gửi kèm `role`.
   - Admin đầu tiên tạo bằng `npm run seed`.
2. **Email** **[chốt]**
   - Duy nhất, không phân biệt hoa thường; lưu dạng chữ thường.
   - Trùng → 409 `Email đã được sử dụng`.
3. **Mật khẩu:** tối thiểu 6 ký tự, lưu hash bcrypt, không bao giờ trả về trong API. **[đề xuất]**
4. **Đăng nhập** bằng email + mật khẩu. **[chốt]**
   - Sai → 401 `Email hoặc mật khẩu không đúng`.
   - Tài khoản bị khoá → 403 `Tài khoản đã bị khoá`.
5. **JWT** **[chốt]**
   - Payload `{ id }`, hết hạn sau 1 ngày.
   - Mỗi request, middleware **đọc lại user trong DB**: bị khoá thì chặn ngay dù token còn hạn; user không còn → 401.
6. **Hồ sơ cá nhân** **[chốt trang; quy tắc đề xuất]**
   - Đổi họ tên được; **email không đổi được**.
   - Đổi mật khẩu cần đủ 3 điều kiện: đúng mật khẩu hiện tại, mật khẩu mới ≥ 6 ký tự và khác mật khẩu cũ, ô nhập lại khớp.

## 3. Sự kiện

### 3.1 Trường dữ liệu **[chốt]**

| Trường | Bắt buộc | Quy tắc |
|---|---|---|
| Tên | ✓ | |
| Danh mục | ✓ | Một trong 6 danh mục cố định (mục 8) |
| Mô tả | | |
| Bắt đầu, Kết thúc | ✓ | Kết thúc **sau** bắt đầu |
| Hình thức | ✓ | `offline` (trực tiếp) hoặc `online` |
| Địa điểm | ✓ nếu offline | |
| Nền tảng | ✓ nếu online | Zoom · Google Meet · Microsoft Teams · Khác |
| Link cuộc họp | ✓ nếu online | URL hợp lệ |
| Meeting ID, Mật khẩu cuộc họp, Hướng dẫn tham gia | | Chỉ dùng khi online |
| Số chỗ tối đa | ✓ | Số nguyên ≥ 1 |
| Hạn đăng ký | | Phải **trước hoặc bằng** giờ bắt đầu. Để trống = đến giờ bắt đầu **[đề xuất]** |
| Ảnh bìa | | JPG/PNG, tối đa 2 MB, upload lên backend. Không có ảnh → hiện nền màu danh mục kèm ô ngày **[đề xuất về giới hạn]** |

### 3.2 Quyền & giới hạn

1. **User sở hữu tối đa 3 sự kiện**; admin không giới hạn. Xoá bớt thì được tạo lại. Kiểm tra ở **backend**: tạo cái thứ 4 → 400 `Bạn chỉ được tạo tối đa 3 sự kiện`. **[chốt]**
2. **Sửa/xoá:** chỉ người tạo hoặc admin; người khác → 403 `Không có quyền`. **[chốt]**
3. **Khi sửa** **[đề xuất]**
   - Chỉ nhận các trường ở mục 3.1. Mọi trường khác trong body (`createdBy`, …) bị bỏ qua.
   - Sửa bằng `doc.set()` + `save()` để validator chạy.
4. **Số chỗ tối đa không được nhỏ hơn số người đã đăng ký.** **[đề xuất]**
5. **Xoá sự kiện thì xoá luôn mọi lượt đăng ký của nó.** **[chốt]**
6. **Thông tin họp online** (link, Meeting ID, mật khẩu, hướng dẫn) chỉ trả về cho người **đã đăng ký**, **người tạo** và **admin**. Người khác chỉ biết sự kiện là online và nền tảng gì. **[chốt]**
7. Id sai định dạng hoặc không tồn tại → 404 `Không tìm thấy`.

### 3.3 Trạng thái (tính ra, không lưu)

Kiểm tra theo thứ tự, gặp điều kiện đúng đầu tiên thì dừng:

| Trạng thái | Điều kiện |
|---|---|
| Đã diễn ra | `startTime <= now` |
| Hết chỗ | số lượt đăng ký ≥ số chỗ tối đa |
| Đã đóng đăng ký | `now >` hạn đăng ký |
| Đang mở | còn lại |

## 4. Đăng ký tham gia

1. **Ai đăng ký được** **[chốt]**
   - User đã đăng nhập; admin không đăng ký.
   - Không đăng ký sự kiện **của chính mình**.
   - Chỉ khi sự kiện **Đang mở** (mục 3.3).
   - Mỗi user chỉ có **một** lượt đăng ký cho mỗi sự kiện.
2. **Form đăng ký** **[chốt]**
   - Họ tên và email lấy từ tài khoản, không sửa ở đây.
   - **Số điện thoại** (bắt buộc): 10 chữ số, bắt đầu bằng 0. **[đề xuất về định dạng]**
   - **Ghi chú cho người tổ chức** (không bắt buộc): tối đa 300 ký tự. **[đề xuất về độ dài]**
3. **Đăng ký là xác nhận ngay**, không cần người tổ chức duyệt. **[đề xuất]**
4. **Sửa thông tin đăng ký** được **đến hạn đăng ký**. **Huỷ đăng ký** được **trước giờ bắt đầu**, phải hỏi xác nhận. **[đề xuất]**
5. **Không vượt số chỗ** khi nhiều người đăng ký cùng lúc: backend kiểm tra và ghi bằng thao tác nguyên tử, không chỉ đếm rồi ghi. **[đề xuất]**
6. **SĐT và ghi chú** chỉ người tạo sự kiện và admin xem được. **[chốt]**
7. **Lưu trữ:** mỗi lượt đăng ký là một document `Registration { event, user, phone, note, createdAt }`, unique theo cặp (event, user). Mô hình này **thay** cho mảng `Event.participants` của thiết kế cũ. **[chốt: có form → phải tách collection]**

## 5. Các trang & cách hiển thị

| Trang | Ai xem | Nội dung |
|---|---|---|
| **Sự kiện** (lịch chung) | Đã đăng nhập | Mọi sự kiện, xếp theo giờ bắt đầu. Có 2 chế độ: **Chi tiết** (mặc định; nhóm theo ngày) và **Lịch** (lịch tháng + dòng giờ của ngày được chọn). **[chốt]** |
| **Đang mở đăng ký** | Mọi người | Chỉ sự kiện Đang mở, xếp theo hạn đăng ký gần nhất. Tìm theo tên, lọc theo danh mục và hình thức. **[chốt]** |
| **Chi tiết sự kiện** | Mọi người | Ảnh bìa, thời gian, địa điểm, mô tả, khung đăng ký. Khung đăng ký đổi theo trạng thái: mở / đã đăng ký / hết chỗ / đã đóng / khách. **[chốt]** |
| **Đăng ký tham gia** | User | Form ở mục 4, sau đó màn hình thành công; dùng lại trang này để sửa thông tin. **[chốt]** |
| **Tạo / Sửa sự kiện** | User, Admin | Trang riêng (không phải hộp thoại), dùng chung một form. **[chốt]** |
| **Lịch của tôi** | User | Sự kiện mình tạo + sự kiện mình đã đăng ký; 2 chế độ như trang Sự kiện. **[chốt]** |
| **Sự kiện tôi đã đăng ký** | User | Tab Sắp tới / Đã qua; sửa thông tin, huỷ đăng ký. **[chốt]** |
| **Người tham gia** | Người tạo, Admin | Họ tên, email, SĐT, ghi chú, thời điểm đăng ký, theo thứ tự đăng ký. Người khác mở link → màn hình "không có quyền" (API trả 403). **[chốt]** |
| **Hồ sơ cá nhân** | Đã đăng nhập | Mục 2.6. **[chốt]** |
| **Quản lý sự kiện** | Admin | Mọi sự kiện; tab Sắp tới / Đã qua; tìm theo tên; lọc theo người tạo; sửa, xoá, xem người tham gia. **[chốt]** |
| **Quản lý tài khoản** | Admin | Mục 6. **[chốt]** |

Nút trên thẻ sự kiện, theo người đang xem **[đề xuất]**:

| Người xem / tình huống | Nút |
|---|---|
| Người tạo, hoặc admin | Người tham gia (n) · Sửa · Xoá |
| User khác, sự kiện Đang mở | Đăng ký |
| User khác, sự kiện Hết chỗ / Đã đóng | Nút tắt kèm lý do |
| Đã đăng ký, sự kiện chưa bắt đầu | Huỷ đăng ký |
| Sự kiện đã diễn ra | Thẻ mờ, không có nút đăng ký hay huỷ |

## 6. Admin quản lý tài khoản **[chốt]**

1. Xem danh sách tài khoản (không kèm mật khẩu).
2. **Khoá:** `lockedAt = now`. **Mở khoá:** `lockedAt = null`. Tài khoản bị khoá không đăng nhập được và bị chặn ngay khi đang dùng.
3. **Xoá:** chỉ khi tài khoản **đã khoá từ 30 ngày trở lên**; nếu chưa → 400 `Chỉ xoá được tài khoản đã khoá từ 30 ngày`.
   - Admin tự bấm xoá; hệ thống không tự xoá.
   - Nút Xoá bị tắt và hiện "còn N ngày" cho tới khi đủ 30 ngày.
4. **Khi xoá một tài khoản**, xoá luôn:
   - các sự kiện người đó tạo, cùng mọi lượt đăng ký của các sự kiện đó;
   - các lượt đăng ký của chính người đó.
5. Không khoá hay xoá được tài khoản admin. **[đề xuất]**

## 7. Quy ước chung

- **Lỗi API:** luôn trả `{ message }` bằng tiếng Việt, kèm HTTP status đúng nghĩa (400 / 401 / 403 / 404 / 409).
- **Kiểm tra ở backend:** mọi quy tắc quyền và giới hạn. Frontend chỉ ẩn hoặc tắt nút cho dễ dùng.
- **Thời gian:** lưu `Date` (UTC); hiển thị giờ địa phương, định dạng `vi-VN`; tuần bắt đầu từ Thứ Hai.
- **Xác nhận trước khi làm:** xoá sự kiện, xoá tài khoản và huỷ đăng ký đều phải hỏi xác nhận (`ConfirmModal`).

## 8. Danh mục cố định **[chốt: cố định; đề xuất: tên & màu]**

| Danh mục | Màu |
|---|---|
| Hội thảo | `#2563EB` |
| Workshop | `#7C3AED` |
| Thể thao | `#16A34A` |
| Nghệ thuật | `#DB2777` |
| Tình nguyện | `#EA580C` |
| Khác | `#6B7280` |

Khai báo **một lần** trong code, dùng chung cho cả backend (validate enum) và frontend (hiển thị).

## 9. Ngoài phạm vi

Không làm các mục sau:

- Thanh toán. Nếu cần demo thì chỉ làm thanh toán giả lập.
- Danh sách chờ (waitlist) khi hết chỗ.
- Duyệt sự kiện hoặc duyệt lượt đăng ký.
- Email / thông báo.
- Sự kiện lặp lại.
- Đặt nhiều chỗ trong một lượt đăng ký.
- Admin quản lý danh mục.
- Quên mật khẩu.
- Tự động xoá tài khoản.

## 10. Tài liệu cũ còn lệch

Những tài liệu dưới đây viết trước các quyết định ở file này và chưa được cập nhật. Khi gặp mâu thuẫn, làm theo file này.

- [docs/superpowers/specs/2026-12-14-event-manager-design.md](superpowers/specs/2026-12-14-event-manager-design.md)
  - Còn mảng `Event.participants`.
  - Ghi "không làm lịch dạng lưới tháng".
  - Chưa có các trường danh mục, hình thức, số chỗ, hạn đăng ký, ảnh bìa.
  - Ghi mọi trang đều cần đăng nhập.
- [docs/superpowers/plans/2026-12-14-event-manager.md](superpowers/plans/2026-12-14-event-manager.md): theo thiết kế cũ, chưa có các trang mới.
- [docs/phan-cong-nghiep-vu.md](phan-cong-nghiep-vu.md): còn `ParticipantsModal`, chưa chia việc cho các trang mới.
- **Code backend:** `backend/models/Event.js` còn mảng `participants`, chưa có các trường mới, chưa có `Registration`.
- **Dữ liệu mẫu:** `backend/db/*.json` và DB `event_manager` trên máy chưa có các trường mới.
