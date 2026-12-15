# Event Manager — Quy tắc nghiệp vụ

Cập nhật: 14/12/2026 · Nguồn sự thật về nghiệp vụ của dự án.

**Khi tài liệu khác mâu thuẫn với file này, làm theo file này.** Danh sách các tài liệu còn lệch nằm ở [mục J](#j-tài-liệu--code-còn-lệch).

- **Mã quy tắc:** `BR-xx`, cố định. Không đánh lại số. Quy tắc bị bỏ thì ghi *(đã bỏ)* và giữ nguyên số. Quy tắc mới lấy số tiếp theo.
- **[chốt]** = người dùng đã quyết.
- **[đề xuất]** = Claude đề xuất, chưa được xác nhận riêng. Có thể đổi; báo nhóm trước khi đổi.
- **Thuật ngữ:**
  - *Mở ĐK* = thời điểm bắt đầu nhận đăng ký.
  - *Đóng ĐK* = thời điểm kết thúc nhận đăng ký.
  - *Bắt đầu* / *Kết thúc* = giờ diễn ra sự kiện.
  - *now* = giờ hiện tại của server.

---

## A. Vai trò & quyền truy cập

- **BR-01 — Ba vai trò.** **[chốt]**
  - *Khách:* chưa đăng nhập.
  - *User:* tài khoản thường.
  - *Admin:* quản trị hệ thống.
- **BR-02 — Khách chỉ xem được 2 trang:** *Sự kiện đang mở đăng ký* và *Chi tiết sự kiện*. **[chốt]**
  - Bấm "Đăng ký" thì chuyển sang đăng nhập, xong quay lại trang cũ.
  - Mọi trang khác cần đăng nhập.
- **BR-03 — Admin không đăng ký tham gia sự kiện.** **[đề xuất]**

## B. Tài khoản

- **BR-04 — Đăng ký tài khoản.** **[chốt]**
  - Nhập họ tên, email, mật khẩu.
  - Tài khoản mới luôn có role `user`, kể cả khi body gửi kèm `role`.
  - Admin đầu tiên tạo bằng `npm run seed`.
- **BR-05 — Email.** **[chốt]**
  - Duy nhất, không phân biệt hoa thường, lưu dạng chữ thường.
  - Trùng → 409 `Email đã được sử dụng`.
- **BR-06 — Mật khẩu.** Tối thiểu 6 ký tự, lưu hash bcrypt, không bao giờ trả về trong API. **[đề xuất]**
- **BR-07 — Đăng nhập** bằng email + mật khẩu. **[chốt]**
  - Sai → 401 `Email hoặc mật khẩu không đúng`.
  - Tài khoản bị khoá → 403 `Tài khoản đã bị khoá`.
- **BR-08 — Phiên đăng nhập.** **[chốt]**
  - Access token là JWT HS256, payload có `{ id, sessionId }` và các claim `iat`, `exp`, `jti`; hết hạn sau **15 phút**. Thời hạn mới được chốt ngày 14/12/2026 khi bổ sung refresh token.
  - Đăng ký/đăng nhập trả `{ token, user }` và cookie refresh token **7 ngày**, `HttpOnly`, `SameSite=Lax`, path `/api/auth`; bật `Secure` khi chạy production qua HTTPS. Refresh token là chuỗi ngẫu nhiên, DB chỉ lưu SHA-256 hash trong collection `RefreshSession`, không lưu token gốc.
  - `POST /api/auth/refresh` đọc refresh token từ cookie, kiểm tra phiên và tài khoản rồi cấp JWT mới, đồng thời thay refresh token bằng thao tác nguyên tử. Token refresh cũ không dùng lại được. Refresh không kéo dài hạn tối đa 7 ngày tính từ lúc tạo phiên.
  - Frontend gửi cookie với `withCredentials`; khi API trả 401, tự refresh rồi thử lại request **một lần**. Các request đồng thời trong một tab dùng chung một lần refresh. Chỉ xoá phiên khi server từ chối xác thực (401 hoặc tài khoản bị khoá), không tự xoá vì lỗi mạng.
  - `POST /api/auth/logout` thu hồi phiên hiện tại và xoá cookie; JWT của phiên đó không dùng được nữa. Các lần đăng nhập khác có phiên riêng. Thiếu cookie vẫn cho đăng xuất thành công.
  - Access token phải thuộc một phiên còn hiệu lực. JWT cũ không có `sessionId` cần đăng nhập lại sau khi cập nhật code.
  - Mỗi request đọc lại user trong DB: bị khoá thì chặn ngay dù token còn hạn; user không còn → 401.
  - Khi kiểm tra phát hiện tài khoản bị khoá hoặc đã xoá, thu hồi mọi phiên của tài khoản đó; mở khoá không khôi phục phiên đã bị thu hồi.
  - CORS chỉ cho frontend đã cấu hình (`FRONTEND_ORIGIN`, mặc định `http://localhost:3000`) gửi cookie. Các POST xác thực từ Origin khác bị từ chối; công cụ API không gửi Origin vẫn dùng được. Frontend/backend phải dùng cùng site (ví dụ cùng `localhost`, khác port).
- **BR-09 — Hồ sơ cá nhân.** **[chốt trang; quy tắc đề xuất]**
  - Đổi được họ tên; email không đổi được.
  - Đổi mật khẩu cần đủ 3 điều kiện: đúng mật khẩu hiện tại, mật khẩu mới ≥ 6 ký tự và khác mật khẩu cũ, ô nhập lại khớp.
  - `PATCH /api/auth/me` chỉ nhận `{ name }`, không cho cập nhật email, role hoặc mật khẩu qua API này.
  - `PATCH /api/auth/password` nhận `{ currentPassword, newPassword, confirmPassword }`; kiểm tra đủ các điều kiện trên ở backend. Sai điều kiện → 400, giữ nguyên mật khẩu đang lưu; thành công lưu hash bcrypt và trả `{ message: 'Đã đổi mật khẩu' }`.

## C. Sự kiện

**BR-10 — Trường dữ liệu.** **[chốt]**

| Trường | Bắt buộc | Quy tắc |
|---|---|---|
| Tên | ✓ | |
| Danh mục | ✓ | Một trong 6 danh mục (BR-17) |
| Mô tả | | |
| Bắt đầu, Kết thúc | ✓ | Xem nhóm D |
| Mở ĐK, Đóng ĐK | ✓ | Xem nhóm D |
| Hình thức | ✓ | `offline` (trực tiếp) hoặc `online` |
| Địa điểm | ✓ nếu offline | |
| Nền tảng | ✓ nếu online | Zoom · Google Meet · Microsoft Teams · Khác |
| Link cuộc họp | ✓ nếu online | URL hợp lệ |
| Meeting ID, Mật khẩu cuộc họp, Hướng dẫn tham gia | | Chỉ dùng khi online |
| Số chỗ tối đa | ✓ | Số nguyên ≥ 1 |
| Ảnh bìa | | JPG/PNG, tối đa 2 MB, upload lên backend. Không có ảnh → nền màu danh mục kèm ô ngày. *(Giới hạn dung lượng: **[đề xuất]**)* |

- **BR-11** *(đã bỏ 14/12/2026)*: ~~Mỗi user sở hữu tối đa 3 sự kiện~~. Không còn giới hạn số sự kiện mỗi tài khoản. **[chốt]**
- **BR-12 — Sửa/xoá sự kiện:** chỉ người tạo hoặc admin; người khác → 403 `Không có quyền`. **[chốt]**
- **BR-13 — Khi sửa** **[đề xuất]**
  - Chỉ nhận các trường ở BR-10; mọi trường khác (`createdBy`, …) bị bỏ qua.
  - Sửa bằng `doc.set()` + `save()` để validator chạy.
- **BR-14 — Số chỗ tối đa** không được nhỏ hơn số người đã đăng ký. **[đề xuất]**
- **BR-15 — Xoá sự kiện** thì xoá luôn mọi lượt đăng ký của nó. **[chốt]**
- **BR-16 — Thông tin họp online** (link, Meeting ID, mật khẩu, hướng dẫn) chỉ dành cho người **đã đăng ký**, **người tạo** và **admin**. Người khác chỉ biết sự kiện là online và dùng nền tảng nào. Người đã đăng ký thấy phần nào, vào lúc nào: theo **BR-49**. **[chốt]**
- **BR-17 — Danh mục cố định**, khai báo một lần và dùng chung cho backend (validate enum) và frontend. **[chốt: cố định; tên & màu: đề xuất]**

| Danh mục | Màu |
|---|---|
| Hội thảo | `#3E4C7A` |
| Workshop | `#74405C` |
| Thể thao | `#5E6B33` |
| Nghệ thuật | `#96650F` |
| Tình nguyện | `#8A5A3B` |
| Khác | `#5C6470` |

Màu đổi ngày 14/12/2026 theo [DESIGN.md](DESIGN.md); dùng cho ô vuông 8px kèm chữ, và làm nền khối sự kiện trên Lịch (chữ trắng). Nghệ thuật đổi từ `#A6751E` sang `#96650F` ngày 15/12/2026 để chữ trắng đạt tương phản 4.5:1. **[chốt 15/12/2026]**

- **BR-18 — Id không hợp lệ.** Id sai định dạng hoặc không tồn tại → 404 `Không tìm thấy`. **[đề xuất]**
- **BR-49 — Thời điểm hiện thông tin vào phòng họp** (sự kiện online). **[chốt]**
  - **Link cuộc họp, mật khẩu và Meeting ID** chỉ hiện cho người **đã đăng ký** khi sự kiện **đang diễn ra**: Bắt đầu ≤ now < Kết thúc.
    - Trước giờ bắt đầu: hiện "Link và mật khẩu hiện lúc 18:00, 22/12/2026".
    - Sau khi kết thúc: ẩn đi, hiện "Sự kiện đã kết thúc".
  - **Hướng dẫn tham gia** hiện ngay sau khi đăng ký, để người tham gia chuẩn bị trước.
  - Backend **không trả** link, mật khẩu, Meeting ID ngoài khoảng thời gian trên. Không chỉ ẩn ở frontend.
  - **Người tạo và admin** luôn thấy đủ thông tin, vì họ là người nhập. **[đề xuất]**

## D. Thời gian & cửa sổ đăng ký

Các mốc luôn phải theo thứ tự:

```
Mở ĐK  <  Đóng ĐK  <  Bắt đầu  <  Kết thúc
```

- **BR-19 — Thứ tự các mốc** như trên; backend kiểm tra khi tạo và mỗi lần sửa, sai → 400. **[đề xuất; mốc Đóng ĐK so với Bắt đầu: xem BR-50]**
  - *(đã bỏ 15/12/2026)*: ~~Đóng ĐK muộn nhất là đúng giờ bắt đầu sự kiện~~. Thay bằng BR-50.
- **BR-50 — Mở ĐK và Đóng ĐK phải trước giờ bắt đầu.** **[chốt 15/12/2026]**
  - Mở ĐK < Đóng ĐK < Bắt đầu, so theo giờ và **không được bằng**: Mở ĐK không được trùng hay sau Đóng ĐK; Đóng ĐK không được trùng giờ bắt đầu.
  - Ví dụ sự kiện bắt đầu 09:00 ngày 20/12 thì Đóng ĐK muộn nhất 08:59 ngày 20/12 (lưu tới phút, BR-29).
  - Sai → 400 `Đăng ký phải đóng trước giờ bắt đầu sự kiện` hoặc `Thời điểm đóng đăng ký phải sau thời điểm mở đăng ký`.
- **BR-20 — Khi tạo sự kiện** **[đề xuất]**
  - *Bắt đầu* > now và *Đóng ĐK* > now.
  - *Mở ĐK* có thể là bây giờ hoặc tương lai. Form điền sẵn = thời điểm tạo. Nếu là quá khứ thì coi như mở ngay.
- **BR-21 — Sửa Mở ĐK:** chỉ khi đăng ký **chưa mở** (now < Mở ĐK). Đã mở thì khoá trường này. **[chốt]**
- **BR-22 — Sửa Đóng ĐK: chỉ được gia hạn.** **[chốt]**
  - Mốc mới phải muộn hơn mốc cũ, > now và < Bắt đầu (BR-50).
  - Muốn đóng sớm hơn thì dùng BR-23, không sửa lùi.
- **BR-23 — Đóng đăng ký sớm.** **[chốt]**
  - Người tạo (và admin **[đề xuất]**) bấm "Đóng đăng ký" khi đăng ký **đang mở**: hệ thống đặt Đóng ĐK = now.
  - Chưa tới giờ mở thì không đóng sớm được, vì sẽ sai thứ tự Mở < Đóng. **[đề xuất]**
- **BR-24 — Mở lại đăng ký.** **[chốt]**
  - Dù đóng do hết hạn hay do đóng sớm, đều mở lại được bằng cách **gia hạn** Đóng ĐK theo BR-22, miễn sự kiện chưa bắt đầu.
  - Không cần cờ "đã đóng sớm": chỉ có một trường Đóng ĐK.
- **BR-25 — Sửa giờ sự kiện.** **[chốt]**
  - Được sửa kể cả khi đã có người đăng ký, miễn: *Bắt đầu* mới > now, *Bắt đầu* mới > Đóng ĐK (BR-50), và *Kết thúc* > *Bắt đầu*. Sai → 400.
  - Người tổ chức tự báo cho người tham gia.
- **BR-26 — Sự kiện đã bắt đầu** (now ≥ Bắt đầu) thì không sửa được nữa, chỉ xem hoặc xoá. **[đề xuất]**
- **BR-27 — Trạng thái sự kiện** tính ra từ dữ liệu, không lưu. Kiểm tra theo thứ tự, gặp điều kiện đúng đầu tiên thì dừng: **[đề xuất]**

| # | Trạng thái | Điều kiện |
|---|---|---|
| 1 | Đã kết thúc | now ≥ Kết thúc |
| 2 | Đang diễn ra | now ≥ Bắt đầu |
| 3 | Chưa mở đăng ký | now < Mở ĐK |
| 4 | Đã đóng đăng ký | now ≥ Đóng ĐK |
| 5 | Hết chỗ | số lượt đăng ký ≥ số chỗ tối đa |
| 6 | Đang mở | còn lại |

- **BR-28 — "Sắp tới" và "Đã qua"** (tab ở các trang danh sách) tính theo **Kết thúc**. Sắp tới = Kết thúc > now, gồm cả sự kiện đang diễn ra. **[đề xuất]**
- **BR-29 — Quy ước thời gian.** **[đề xuất]**
  - *now* là giờ server; mọi so sánh thời gian làm ở backend.
  - Lưu `Date` (UTC), độ chính xác đến phút.
  - Hiển thị giờ địa phương, định dạng `vi-VN`; tuần bắt đầu từ Thứ Hai.
  - Sự kiện kéo dài qua nhiều ngày hiện trên lịch ở **ngày bắt đầu**.
- **BR-30 — Khoá tài khoản 30 ngày** tính đủ 30 × 24 giờ kể từ `lockedAt`. **[đề xuất]**

## E. Đăng ký tham gia

- **BR-31 — Ai đăng ký được.** **[chốt]**
  - User đã đăng nhập, không phải admin (BR-03).
  - Không đăng ký sự kiện **của chính mình**, hay sự kiện mình **trong ban tổ chức** (BR-52, thêm 15/12/2026).
  - Chỉ khi trạng thái là **Đang mở** (BR-27).
  - Mỗi user chỉ có **một** lượt đăng ký cho mỗi sự kiện.
- **BR-32 — Form đăng ký.** **[chốt]**
  - Họ tên và email lấy từ tài khoản, không sửa ở đây.
  - **Số điện thoại** (bắt buộc): 10 chữ số, bắt đầu bằng 0. **[đề xuất về định dạng]**
  - **Ghi chú cho người tổ chức** (không bắt buộc): tối đa 300 ký tự. **[đề xuất về độ dài]**
- **BR-33 — Đăng ký là xác nhận ngay**, không cần người tổ chức duyệt. **[đề xuất]**
- **BR-34 — Sửa thông tin đăng ký** (SĐT, ghi chú) chỉ được khi đăng ký **còn mở**: now < Đóng ĐK, kể cả lúc sự kiện đã hết chỗ. **[chốt 14/12/2026]**
  - Sự kiện **đã đóng đăng ký**, dù do hết hạn hay do người tổ chức đóng sớm (BR-23), thì người tham gia **không được sửa** thông tin đăng ký nữa → 400 `Đăng ký đã đóng, không sửa được thông tin`.
  - Người tổ chức mở lại bằng cách gia hạn (BR-24) thì sửa lại được.
  - Huỷ đăng ký vẫn theo BR-35 (được tới giờ bắt đầu); huỷ không phải là sửa thông tin.
- **BR-35 — Huỷ đăng ký** được khi **now < Bắt đầu**, phải hỏi xác nhận. Huỷ thì trả lại chỗ; nếu đăng ký vẫn đang mở thì người khác đăng ký vào được. **[đề xuất]**
- **BR-36 — Không vượt số chỗ** khi nhiều người đăng ký cùng lúc: backend kiểm tra và ghi bằng thao tác nguyên tử, không chỉ đếm rồi ghi. **[đề xuất]**
- **BR-37 — SĐT và ghi chú** của người đăng ký chỉ người tạo sự kiện, **thành viên ban tổ chức** (BR-52, thêm 15/12/2026) và admin xem được. **[chốt]**
- **BR-38 — Lưu trữ.** **[chốt: có form → phải tách collection]**
  - Mỗi lượt đăng ký là một document `Registration { event, user, phone, note, seat, ticketCode, qrPath, checkedInAt, checkedInBy, createdAt, updatedAt }`, unique theo cặp (event, user). Vé và soát vé: BR-53, BR-54. `seat` (1…capacity, unique theo cặp (event, seat)) là cách backend thực hiện BR-36.
  - Mô hình này thay cho mảng `Event.participants` của thiết kế cũ.

## E2. Ban tổ chức, vé & soát vé

Thiết kế: [superpowers/specs/2026-12-15-ve-va-ban-to-chuc-design.md](superpowers/specs/2026-12-15-ve-va-ban-to-chuc-design.md).

- **BR-52 — Ban tổ chức sự kiện.** **[chốt 15/12/2026]**
  - Mỗi sự kiện có danh sách thành viên ban tổ chức, không gồm người tạo.
  - **Chỉ người tạo** thêm/bớt thành viên. **Admin không thêm/bớt**: admin chỉ quản lý chung các sự kiện và tài khoản, không can thiệp nhân sự nội bộ của sự kiện.
  - Thêm bằng email. Không thêm được: chính người tạo, tài khoản admin, tài khoản đang bị khoá, người đã có trong ban (409), người đã đăng ký sự kiện đó (phải huỷ đăng ký trước). **[đề xuất về điều kiện]**
  - Thành viên được **soát vé** (BR-54) và **xem danh sách người tham gia kèm SĐT, ghi chú** (BR-37). Không sửa, xoá, đóng đăng ký, hay thêm/bớt thành viên. Không đăng ký tham gia sự kiện đó (BR-31).
  - Sự kiện mình trong ban tổ chức hiện ở Lịch của tôi, JSON sự kiện có `isOrganizer`.
- **BR-53 — Vé vào cửa.** **[chốt 15/12/2026]**
  - Chỉ sự kiện **trực tiếp** có vé. Mỗi lượt đăng ký có **mã vé** ngẫu nhiên 8 ký tự (bỏ `0 O 1 I L`), hiển thị `XXXX-XXXX`, duy nhất toàn hệ thống; nhập không phân biệt hoa thường, bỏ qua gạch và khoảng trắng. **[đề xuất về định dạng]**
  - **Ảnh QR** chứa link `<địa chỉ web>/events/<id>/checkin?code=<mã>`, tạo ở backend, lưu ở `backend/qrs/<event-id>/<tên ngẫu nhiên>.png`; DB lưu mã (`ticketCode`) và đường dẫn ảnh (`qrPath`). Tên file là chuỗi ngẫu nhiên 128 bit, không chứa mã vé, để không ai dò được mã vé qua đường dẫn ảnh; mã vé vẫn 8 ký tự cho dễ nhập tay. Ảnh thiếu thì tạo lại khi người tham gia xem vé.
  - Chỉ **chủ vé** thấy mã và QR, và chỉ **từ 1 tiếng trước giờ bắt đầu**, cùng lúc mở soát vé (BR-54): trang Đã đăng ký luôn có nút *Hiện vé vào cửa*, bấm mở hộp thoại; trước mốc đó hộp thoại chỉ báo "vé hiện lúc …", không có mã và QR. Backend không trả `ticketCode`, `qrPath` trước mốc đó (có `hasTicket`, `ticketOpensAt`). Người tổ chức không thấy mã vé trong danh sách người tham gia. **[chốt 15/12/2026]**
  - Huỷ đăng ký thì vé hết hiệu lực và xoá ảnh; đăng ký lại có mã mới. Xoá sự kiện thì xoá cả thư mục ảnh QR của nó.
- **BR-54 — Soát vé.** **[đề xuất 15/12/2026; chủ dự án đã duyệt thiết kế]**
  - Người soát: **người tạo** và **thành viên ban tổ chức**. **Admin không soát vé** → 403.
  - Chỉ trong khung **từ 1 tiếng trước giờ bắt đầu tới giờ kết thúc**, trùng lúc vé hiện cho người tham gia (BR-53); ngoài khung → 400 `Chưa tới giờ soát vé (mở lúc …)` / `Sự kiện đã kết thúc`.
  - Mã không thuộc sự kiện này → 404 `Vé không hợp lệ cho sự kiện này` (không nói vé thuộc sự kiện nào).
  - Mỗi vé vào **một lần**; soát lại → 409 `Vé đã dùng lúc …, người soát: …`. Hai người soát cùng một vé cùng lúc thì chỉ một bên thành công.
  - Xem trước vé (tên, email, ghế, đã vào chưa) không ghi gì; bấm xác nhận mới ghi `checkedInAt`, `checkedInBy`.
- **BR-55 — Đã vào cửa thì không huỷ đăng ký** được nữa (soát vé mở trước giờ bắt đầu, còn BR-35 cho huỷ tới giờ bắt đầu) → 400 `Bạn đã vào cửa, không huỷ đăng ký được nữa`. **[đề xuất]**

## F. Các trang & hiển thị

**BR-39 — Danh sách trang.**

| Trang | Ai xem | Nội dung |
|---|---|---|
| **Sự kiện** (lịch chung) | Đã đăng nhập | Mọi sự kiện, xếp theo giờ bắt đầu. Có 2 chế độ: **Chi tiết** (mặc định; nhóm theo ngày) và **Lịch** (lịch tháng + dòng giờ của ngày được chọn). **[chốt]** |
| **Đang mở đăng ký** | Mọi người | Chỉ sự kiện ở trạng thái Đang mở, xếp theo Đóng ĐK gần nhất. Tìm theo tên, lọc theo danh mục và hình thức. **[chốt]** |
| **Chi tiết sự kiện** | Mọi người | Ảnh bìa, thời gian, địa điểm, mô tả, khung đăng ký. Khung đăng ký đổi theo trạng thái (BR-27) và theo người xem (khách / đã đăng ký). Chưa mở thì hiện "Mở đăng ký lúc …". **[chốt; dòng chưa mở: đề xuất]** |
| **Đăng ký tham gia** | User | Form BR-32, sau đó màn hình thành công; dùng lại trang này để sửa thông tin (BR-34). **[chốt]** |
| **Tạo / Sửa sự kiện** | User, Admin | Trang riêng, không phải hộp thoại, dùng chung một form. Trường bị khoá theo BR-21, BR-22, BR-26 thì hiện tắt kèm lý do. Trang Sửa có nút "Đóng đăng ký" (BR-23). **[chốt]** |
| **Lịch của tôi** | User | Sự kiện mình tạo + sự kiện mình đã đăng ký; 2 chế độ như trang Sự kiện. **[chốt]** |
| **Sự kiện tôi đã đăng ký** | User | Tab Sắp tới / Đã qua (BR-28); sửa thông tin, huỷ đăng ký. **[chốt]** |
| **Người tham gia** | Người tạo, Admin | Họ tên, email, SĐT, ghi chú, thời điểm đăng ký, theo thứ tự đăng ký. Người khác mở link → màn hình "không có quyền" (API trả 403). **[chốt]** |
| **Hồ sơ cá nhân** | Đã đăng nhập | BR-09. **[chốt]** |
| **Quản lý sự kiện** | Admin | Mọi sự kiện; tab Sắp tới / Đã qua; tìm theo tên; lọc theo người tạo; sửa, xoá, xem người tham gia, đóng đăng ký. **[chốt]** |
| **Quản lý tài khoản** | Admin | Nhóm G. **[chốt]** |

**BR-40 — Nút trên thẻ sự kiện**, theo người đang xem, ở trang Lịch của tôi. Trang Sự kiện chỉ để xem, theo BR-51. **[đề xuất]**

| Người xem / tình huống | Nút |
|---|---|
| Người tạo, hoặc admin | Người tham gia (n) · Sửa · Xoá |
| User khác, sự kiện Đang mở | Đăng ký |
| User khác, sự kiện Chưa mở / Đã đóng / Hết chỗ | Nút tắt kèm lý do (Chưa mở thì kèm giờ mở) |
| Đã đăng ký, sự kiện chưa bắt đầu | Huỷ đăng ký |
| Sự kiện Đang diễn ra / Đã kết thúc | Thẻ mờ, không có nút đăng ký hay huỷ |

**BR-51 — Trang Sự kiện (`/events`) chỉ để xem.** **[chốt 15/12/2026]**
- Ở cả chế độ Chi tiết và Lịch, mỗi sự kiện chỉ có nút **Xem chi tiết** dẫn tới trang Chi tiết, kể cả sự kiện đang diễn ra và đã kết thúc. Không có nút Đăng ký, Huỷ đăng ký, Sửa, Xoá, Người tham gia.
- Các thao tác đó làm ở trang Chi tiết, Lịch của tôi (BR-40), Đã đăng ký và trang quản lý.

## G. Admin quản lý tài khoản

- **BR-41 — Xem danh sách tài khoản**, không kèm mật khẩu. **[chốt]**
- **BR-42 — Khoá và mở khoá.** **[chốt]**
  - Khoá: `lockedAt = now`. Mở khoá: `lockedAt = null`.
  - Khoá thu hồi ngay mọi phiên đăng nhập của user (BR-08). Mở khoá cho phép đăng nhập lại, không khôi phục những phiên đã thu hồi.
  - Tài khoản bị khoá không đăng nhập được và bị chặn ngay khi đang dùng (BR-08).
- **BR-43 — Xoá tài khoản** chỉ khi đã khoá đủ 30 ngày (BR-30). **[chốt]**
  - Chưa đủ → 400 `Chỉ xoá được tài khoản đã khoá từ 30 ngày`.
  - Admin tự bấm xoá; hệ thống không tự xoá.
  - Nút Xoá bị tắt và hiện "còn N ngày" cho tới khi đủ.
- **BR-44 — Khi xoá một tài khoản**, xoá luôn: **[chốt]**
  - các sự kiện người đó tạo, cùng mọi lượt đăng ký của các sự kiện đó;
  - các lượt đăng ký của chính người đó;
  - ảnh QR vé của các lượt đăng ký trên, và tên người đó trong mọi ban tổ chức (BR-52, BR-53; thêm 15/12/2026).
- **BR-45 — Bảo vệ tài khoản admin.**
  - Không khoá hoặc mở khoá tài khoản admin, kể cả chính admin đang thao tác → 400 `Không thể thao tác trên tài khoản admin`. **[chốt 14/12/2026]**
  - Không xoá tài khoản admin. **[đề xuất]**

## H. Quy ước chung

- **BR-46 — Lỗi API** luôn trả `{ message }` bằng tiếng Việt, kèm HTTP status đúng nghĩa (400 / 401 / 403 / 404 / 409). **[đề xuất]**
- **BR-47 — Kiểm tra ở backend.** Mọi quy tắc quyền, giới hạn và thời gian đều kiểm tra ở backend; frontend chỉ ẩn hoặc tắt nút cho dễ dùng. **[chốt]**
- **BR-48 — Hỏi xác nhận** trước khi xoá sự kiện, xoá tài khoản, huỷ đăng ký và đóng đăng ký sớm. **[đề xuất]**

## I. Ngoài phạm vi

Không làm các mục sau:

- Thanh toán. Nếu cần demo thì chỉ làm thanh toán giả lập.
- Danh sách chờ (waitlist).
- Duyệt sự kiện hoặc duyệt lượt đăng ký.
- Email / thông báo, kể cả khi đổi giờ sự kiện.
- Sự kiện lặp lại.
- Đặt nhiều chỗ trong một lượt đăng ký.
- Admin quản lý danh mục.
- Quên mật khẩu.
- Tự động xoá tài khoản.

---

## Lịch sử rà soát thời gian (14/12/2026)

Các thay đổi so với bản trước khi thêm cửa sổ đăng ký:

| Trước | Sau |
|---|---|
| Hạn đăng ký **không bắt buộc**, để trống = giờ bắt đầu | Bắt buộc có **Mở ĐK** và **Đóng ĐK** (BR-10, BR-19) |
| Muốn mở lại thì "lùi hạn" (chưa thành quy tắc) | Chỉ được gia hạn (BR-22); đóng sớm (BR-23); mở lại bằng gia hạn (BR-24) |
| Sửa giờ sự kiện không ràng buộc với hạn đăng ký | Bắt đầu mới phải > Đóng ĐK (BR-50) và > now (BR-25); đã bắt đầu thì không sửa (BR-26) |
| "Đã diễn ra" khi now ≥ Bắt đầu | Tách thành **Đang diễn ra** và **Đã kết thúc**; thêm **Chưa mở đăng ký** (BR-27) |
| Tab Sắp tới / Đã qua chưa định nghĩa | Tính theo giờ Kết thúc (BR-28) |
| Sửa thông tin đăng ký "đến hạn đăng ký" | Đến khi đăng ký đóng, kể cả đóng sớm; mở lại thì sửa lại được (BR-34) |
| Người đã đăng ký thấy link/mật khẩu họp ngay sau khi đăng ký | Chỉ thấy trong lúc sự kiện đang diễn ra; hướng dẫn thấy ngay (BR-49) |
| Huỷ đăng ký trước giờ bắt đầu | Giữ nguyên; thêm việc trả lại chỗ (BR-35) |

## J. Tài liệu & code còn lệch

Những tài liệu và code dưới đây viết trước các quyết định ở file này và chưa được cập nhật. Khi gặp mâu thuẫn, làm theo file này.

- **Thiết kế UI trên canvas:** đã theo nhóm D và BR-49 (cập nhật 14/12/2026). Chỉ vẽ một phần trạng thái; ví dụ trang Sửa chỉ minh hoạ trường hợp đăng ký đã đóng.
- [docs/superpowers/specs/2026-12-14-event-manager-design.md](superpowers/specs/2026-12-14-event-manager-design.md)
  - Còn mảng `Event.participants`.
  - Ghi "không làm lịch dạng lưới tháng".
  - Chưa có các trường mới, chưa có cửa sổ đăng ký.
  - Ghi mọi trang đều cần đăng nhập.
- [docs/superpowers/plans/2026-12-14-event-manager.md](superpowers/plans/2026-12-14-event-manager.md): theo thiết kế cũ.
- **Code:** từ 15/12/2026 mọi controller đã cài đặt và frontend gọi API thật; không còn lệch đã biết so với file này.
