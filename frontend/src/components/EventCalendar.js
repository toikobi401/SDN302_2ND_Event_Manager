// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Chế độ Lịch: lịch tháng (tuần bắt đầu Thứ Hai) + dòng giờ của ngày đang chọn + thẻ chi tiết của khối đang chọn.
import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { useAuth } from '../AuthContext';
import { useCategories } from '../CategoriesContext';
import { dayKey, formatTime, weekday } from '../dateUtils';
import { categoryOf } from './EventBits';
import { EventRow } from './EventList';

const HP = 48; // px cho 1 giờ trên dòng giờ
const MIN_BLK = 26; // px: khối ngắn nhất vẫn đọc được tên
const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const d = (x) => new Date(x);

// Các sự kiện chồng giờ nhau (kể cả chồng gián tiếp) là một nhóm: trong khung giờ của nhóm, mỗi sự kiện một cột
// nằm cạnh nhau; nhóm khác và sự kiện không trùng ai thì rộng hết dòng. Trả [{ e, l: cột, n: số cột của nhóm }].
// Khối ngắn được nới tới MIN_BLK, nên tính chồng theo giờ kết thúc khi đã nới để khối không đè lên nhau.
export function lanes(list) {
  const end = (e) => Math.max(+d(e.endTime), +d(e.startTime) + (MIN_BLK / HP) * 36e5);
  const sorted = [...list].sort((a, b) => d(a.startTime) - d(b.startTime) || end(b) - end(a));
  const placed = [];
  let group = [], cols = [], groupEnd = -Infinity;
  const close = () => { for (const p of group) p.n = cols.length; group = []; cols = []; };
  for (const e of sorted) {
    const s = +d(e.startTime);
    if (s >= groupEnd) { close(); groupEnd = -Infinity; }
    let l = cols.findIndex((t) => t <= s);
    if (l < 0) { l = cols.length; cols.push(end(e)); } else cols[l] = end(e);
    groupEnd = Math.max(groupEnd, end(e));
    const p = { e, l };
    group.push(p); placed.push(p);
  }
  close();
  return placed;
}

export default function EventCalendar({ events, onChanged, viewOnly }) {
  const { user } = useAuth();
  const today = new Date();
  const [ym, setYm] = useState([today.getFullYear(), today.getMonth()]);
  const [sel, setSel] = useState(dayKey(today));
  const [selId, setSelId] = useState(null);
  const [y, m] = ym;

  const { categories } = useCategories();
  // Màu theo danh mục (BR-17), chữ trắng; quan hệ với người xem hiện bằng ★ (tổ chức) / ✓ (đã đăng ký)
  const mark = (e) => (user && e.createdBy._id === user._id ? '★ ' : e.isRegistered ? '✓ ' : '');
  const paint = (e) => { const c = categoryOf(e.category, categories).color; return { background: c, borderColor: c }; };
  const byDay = {};
  for (const e of events) { const k = dayKey(e.startTime); (byDay[k] = byDay[k] || []).push(e); }

  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const total = Math.ceil((offset + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  const cells = Array.from({ length: total }, (_, i) => new Date(y, m, 1 - offset + i));

  const dayEvs = byDay[sel] || [];
  const selected = dayEvs.find((e) => e._id === selId) || dayEvs[0];
  const startH = Math.min(8, ...dayEvs.map((e) => d(e.startTime).getHours()));
  // BR-29: sự kiện kéo sang hôm sau chỉ hiện ở ngày bắt đầu, khối dừng ở 24:00
  const endHour = (e) => (dayKey(e.endTime) === sel ? d(e.endTime).getHours() + d(e.endTime).getMinutes() / 60 : 24);
  const endH = Math.max(18, ...dayEvs.map((e) => Math.ceil(endHour(e))));
  const placed = lanes(dayEvs);
  const selDate = new Date(`${sel}T00:00`);
  const move = (n) => setYm(([yy, mm]) => (mm + n < 0 ? [yy - 1, 11] : mm + n > 11 ? [yy + 1, 0] : [yy, mm + n]));
  const pick = (k) => { setSel(k); setSelId(null); };

  return (
    <div className="d-flex flex-wrap gap-4 align-items-start mt-3">
      <section aria-label="Lịch tháng" style={{ flex: '3 1 560px', minWidth: 0 }}>
        <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
          <h2 className="mb-0" style={{ fontSize: 20, fontWeight: 600 }}>Tháng {m + 1}, {y}</h2>
          <div className="d-flex gap-2">
            <Button size="sm" variant="outline-dark" onClick={() => { setYm([today.getFullYear(), today.getMonth()]); pick(dayKey(today)); }}>Hôm nay</Button>
            <Button size="sm" variant="outline-dark" aria-label="Tháng trước" onClick={() => move(-1)}>‹</Button>
            <Button size="sm" variant="outline-dark" aria-label="Tháng sau" onClick={() => move(1)}>›</Button>
          </div>
        </div>
        <div className="cal-grid">
          {WEEK.map((w) => <div key={w} className="cal-head cap">{w}</div>)}
          {cells.map((c) => {
            const k = dayKey(c), list = byDay[k] || [];
            if (c.getMonth() !== m) return <div key={k} className="cal-cell out"><span className="cal-num">{c.getDate()}</span></div>;
            return (
              <button key={k} type="button" className={`cal-cell${k === sel ? ' sel' : ''}`} aria-pressed={k === sel}
                aria-label={`${c.getDate()} tháng ${m + 1}, ${list.length ? `${list.length} sự kiện` : 'không có sự kiện'}`} onClick={() => pick(k)}>
                <span className={`cal-num${k === dayKey(today) ? ' today' : ''}`}>{c.getDate()}</span>
                {list.slice(0, 2).map((e) => (
                  <span key={e._id} className={`chip cat${e.status === 'ended' ? ' ended' : ''}`} style={paint(e)}>{mark(e)}{formatTime(e.startTime)} {e.title}</span>
                ))}
                {list.length > 2 && <span className="cap ps-1">+{list.length - 2} nữa</span>}
              </button>
            );
          })}
        </div>
        <div className="d-flex flex-wrap gap-3 mt-2 text-ink-2" style={{ fontSize: 13 }}>
          {categories.map((c) => <span key={c.name} className="d-inline-flex align-items-center gap-2"><span className="swatch" style={{ width: 12, height: 12, background: c.color }} />{c.name}</span>)}
          <span aria-hidden="true" style={{ color: 'var(--rule-strong)' }}>/</span>
          <span>★ Bạn tổ chức</span><span>✓ Đã đăng ký</span><span>Mờ = đã kết thúc</span>
          <span className="d-inline-flex align-items-center gap-2"><span className="swatch" style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--accent)' }} />Hôm nay</span>
        </div>
      </section>

      <section aria-label="Lịch trình trong ngày" className="sheet p-3" style={{ flex: '2 1 360px', minWidth: 0 }}>
        <div className="d-flex align-items-baseline justify-content-between gap-2">
          <h2 className="mb-0" style={{ fontSize: 16, fontWeight: 600 }}>{weekday(selDate)}, {selDate.toLocaleDateString('vi-VN')}</h2>
          <span className="text-ink-2" style={{ fontSize: 13 }}>{dayEvs.length ? `${dayEvs.length} sự kiện` : ''}</span>
        </div>
        {!dayEvs.length ? (
          <p className="text-ink-2 text-center my-4" style={{ fontSize: 14 }}>Không có sự kiện trong ngày này.</p>
        ) : (
          <>
            <div className="timeline" style={{ height: (endH - startH) * HP }}>
              {Array.from({ length: endH - startH + 1 }, (_, i) => (
                <div key={i} className="hour" style={{ top: i * HP }}><span>{String(startH + i).padStart(2, '0')}:00</span><i /></div>
              ))}
              <div className="lanes">
                {placed.map(({ e, l, n }) => {
                  const s = d(e.startTime), sh = s.getHours() + s.getMinutes() / 60, top = (sh - startH) * HP;
                  return (
                    <button key={e._id} type="button" aria-pressed={e === selected}
                      className={`blk cat${e === selected ? ' sel' : ''}${e.status === 'ended' ? ' ended' : ''}`} onClick={() => setSelId(e._id)}
                      style={{ ...paint(e), top, height: Math.max(MIN_BLK, (endHour(e) - sh) * HP - 3), left: `calc(${(l * 100) / n}% + 2px)`, width: `calc(${100 / n}% - 4px)` }}>
                      <span className="fw-semibold text-truncate" style={{ fontSize: 14 }}>{mark(e)}{e.title}</span>
                      <span className="mono" style={{ fontSize: 12 }}>{formatTime(e.startTime)} đến {formatTime(e.endTime)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            {selected && <div style={{ borderTop: '1px solid var(--ink)' }}><EventRow event={selected} onChanged={onChanged} viewOnly={viewOnly} /></div>}
          </>
        )}
      </section>
    </div>
  );
}
