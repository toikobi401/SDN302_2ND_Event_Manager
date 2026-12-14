// Dùng chung — tiêu đề trang theo docs/DESIGN.md (32/700, mô tả 16 chữ phụ, hành động bên phải)
export default function PageHeader({ title, sub, children }) {
  return (
    <div className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-3">
      <div>
        <h1 className="mb-0" style={{ fontSize: 32, fontWeight: 700 }}>{title}</h1>
        {sub && <p className="mb-0 mt-2 text-ink-2">{sub}</p>}
      </div>
      {children}
    </div>
  );
}
