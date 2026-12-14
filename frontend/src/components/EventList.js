// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
// TODO(TV2): nhóm theo ngày (groupByDay), nút Sửa/Xoá/Đăng ký/Hủy theo quyền, gọi onChanged() sau mỗi thao tác
export default function EventList({ events = [], onChanged }) {
  return <p className="text-muted">{events.length} sự kiện</p>;
}
