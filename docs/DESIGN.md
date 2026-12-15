# Event Manager — Định hướng giao diện

Cập nhật 14/12/2026, sau đợt DeSlop. Mọi màn hình làm theo file này và artboard **6 · Thành phần & quy ước** trên canvas (link trong [AGENTS.md](../AGENTS.md)). Màn hình cần một kiểu hiển thị mới thì thêm vào đây trước, không tự chế ngay trong trang.

## Tính cách

**Đúng giờ · bảng tin · thân quen.** Đây là bảng sự kiện của một câu lạc bộ hoặc khoa: người xem cần biết *khi nào*, *ở đâu*, *còn chỗ không*.

Lấy cảm hứng từ cách tổ chức thông tin của:
- **Bảng giờ tàu:** giờ đứng đầu, cột thẳng hàng, chữ số đều nhau.
- **Bảng tin giấy ở giảng đường:** nền giấy, mực đen, đường kẻ.
- **Tờ lịch bloc:** số ngày to, Chủ nhật in đỏ.

## Điểm nhấn duy nhất: giờ là nhân vật chính

- Mỗi hàng sự kiện mở đầu bằng **giờ bắt đầu**, font JetBrains Mono, cỡ 25, trong một cột rộng cố định 104px. Giờ kết thúc ghi nhỏ ngay dưới.
- Mỗi ngày mở đầu bằng một **dải lịch bloc**: số ngày mono cỡ 32, kèm thứ và tháng in hoa nhỏ, kẻ dưới bằng màu mực.
- Mọi thứ khác để tiết chế. Không thêm điểm nhấn thứ hai.

## Token

Dán nguyên khối này vào `frontend/src/index.css`:

```css
:root {
  --paper: #F7F4EE;        /* nền trang */
  --surface: #FFFDF9;      /* mặt giấy: form, bảng, menu */
  --rule: #E3DDD2;         /* đường kẻ mảnh */
  --rule-strong: #C9C0B1;  /* viền ô nhập */
  --ink: #1D1B17;          /* chữ, viền nút, đường kẻ đậm */
  --ink-2: #5F5A51;        /* chữ phụ, nhãn (6.2:1 trên nền giấy) */
  --accent: #C23B22;       /* đỏ son, dùng dè sẻn (xem dưới) */
  --danger: #8F2A1A;       /* xoá, lỗi */
  --r: 2px;                /* bo góc duy nhất */
  --sans: 'Be Vietnam Pro', system-ui, sans-serif;
  --mono: 'JetBrains Mono', ui-monospace, monospace;

  /* React-Bootstrap */
  --bs-body-bg: var(--paper); --bs-body-color: var(--ink); --bs-primary: #C23B22;
  --bs-border-color: var(--rule); --bs-border-radius: 2px; --bs-body-font-family: var(--sans);
}
body { font-variant-numeric: tabular-nums; }
```

**Màu đỏ son chỉ dùng cho 4 việc:**
- nút hành động chính, mỗi vùng tối đa một nút;
- trạng thái *Đang diễn ra*;
- ngày hôm nay và Chủ nhật;
- vạch giờ hiện tại trên lịch.

Ngoài 4 việc đó, mọi thứ dùng màu mực.

**Danh mục (BR-17):** hiện bằng một ô vuông 8px kèm chữ, không tô nền thẻ. Ngoại lệ duy nhất: trên **Lịch**, khối và nhãn sự kiện tô nền màu danh mục, chữ trắng; ★ = bạn tổ chức, ✓ = đã đăng ký, đã kết thúc thì mờ (15/12/2026).

| Danh mục | Màu | Nền poster |
|---|---|---|
| Hội thảo | `#3E4C7A` | `#E6E8EF` |
| Workshop | `#74405C` | `#EEE5EA` |
| Thể thao | `#5E6B33` | `#E8EADF` |
| Nghệ thuật | `#96650F` | `#F2EAD9` |
| Tình nguyện | `#8A5A3B` | `#EFE6DE` |
| Khác | `#5C6470` | `#E9E8E4` |

Frontend lấy tên/màu danh mục từ `GET /api/public/categories`, không khai báo lại bảng màu. Các nền poster nhạt ở trên là mẫu tham chiếu; khi dùng API, tạo nền bằng `color-mix(in srgb, <màu danh mục> 14%, white)`. Trong lúc chưa có danh mục, dùng nền giấy và màu mực trung tính.

**Chữ**
- *Be Vietnam Pro* 400/600/700 cho nội dung. *JetBrains Mono* 500/600 cho giờ, ngày, số chỗ, SĐT, mã.
- Thang cỡ chữ: **12 · 14 · 16 · 20 · 25 · 32**; riêng ngày trên poster ảnh bìa dùng 40.
- Nhãn in hoa nhỏ: cỡ 12, đậm 600, giãn chữ `0.06em`.

**Khoảng cách:** 4 · 8 · 12 · 16 · 24 · 32 · 48.

**Hình khối:**
- Bo góc duy nhất 2px; chỉ avatar là hình tròn.
- Phân lớp bằng **đường kẻ**, không đổ bóng. Riêng hộp thoại có một mức bóng `0 12px 32px rgba(29,27,23,.18)`.

## Cách trình bày

| Thành phần | Làm | Không làm |
|---|---|---|
| Danh sách sự kiện | Hàng kẻ ngang: cột giờ · nội dung · nút | Mỗi sự kiện một Card |
| Trạng thái | Chữ in hoa nhỏ: `ĐANG MỞ`, `HẾT CHỖ`, `✓ ĐÃ ĐĂNG KÝ`, `● ĐANG DIỄN RA` (đỏ son) | Badge pill có nền màu |
| Form tạo/sửa | Một mặt giấy, kẻ đậm ở đầu, các phần ngăn bằng đường kẻ | Mỗi phần một Card |
| Bảng | `Table size="sm"`; tiêu đề cột in hoa nhỏ, kẻ dưới màu mực | Bảng thưa, viền khắp nơi |
| Ảnh bìa trống | Poster chữ: danh mục + ngày mono cỡ 40 trên nền màu danh mục | Icon ảnh nằm giữa khung |
| Ảnh bìa có ảnh | Hàng ở chế độ Chi tiết: ảnh làm nền cả hàng, phủ lớp màu giấy 84%; dải 280px đầu trang Chi tiết: nhãn và ngày đặt trên nền giấy | Chữ đặt thẳng lên ảnh không có lớp phủ |
| Avatar | Chữ cái màu mực trên nền giấy, viền mảnh | Màu nền ngẫu nhiên |
| Lịch tháng | Ô và khối sự kiện tô nền màu danh mục, chữ trắng; ★ = bạn tổ chức, ✓ = đã đăng ký; đã kết thúc mờ 55%; chú thích 6 màu dưới lịch | Tô màu theo xanh/đỏ; chỉ phân biệt bằng màu |
| Menu | Mục đang chọn gạch chân 2px màu mực; logo là con dấu ngày `14.12` | Nền xanh cho mục đang chọn |

## Văn bản

- **Xưng hô:** câu nói với người dùng xưng **"bạn"**; "của tôi" chỉ dùng trong tên menu (Lịch của tôi).
- **Viết đủ "đăng ký"**, không viết tắt "ĐK".
- **Không dùng dấu gạch ngang dài (—)** trong giao diện; dùng dấu chấm, dấu phẩy hoặc ngoặc đơn. Khoảng giờ viết "09:00 đến 11:00", hoặc dùng gạch nối ngắn (–).
- **Nút ghi đúng hành động:** "Xoá sự kiện", "Đóng đăng ký", không dùng "OK" hay "Xác nhận" chung chung.
- **Hộp xác nhận nêu hậu quả:** "2 lượt đăng ký sẽ bị xoá. Không thể hoàn tác."
- **Thông báo lỗi** nói chuyện gì đã xảy ra và cần làm gì; không dùng dấu chấm than.

## Ba quyết định mà một template sẽ không có

1. Cột giờ font mono đứng đầu mọi hàng sự kiện, kể cả trong lịch và bảng.
2. Dải ngày kiểu lịch bloc, Chủ nhật và hôm nay in đỏ son.
3. Logo là con dấu ngày hôm nay; trạng thái là chữ in hoa nhỏ thay cho badge màu.
