import { groupByDay, toLocalInput, fromLocalInput, formatTime } from './dateUtils';

test('toLocalInput giữ giờ địa phương, đi một vòng không lệch', () => {
  const d = new Date(2026, 11, 15, 9, 5);
  expect(toLocalInput(d)).toBe('2026-12-15T09:05');
  expect(new Date(fromLocalInput(toLocalInput(d))).getTime()).toBe(d.getTime());
  expect(toLocalInput(null)).toBe('');
});

test('groupByDay gom theo ngày bắt đầu, giữ thứ tự', () => {
  const e = (day, h) => ({ _id: `${day}-${h}`, startTime: new Date(2026, 11, day, h).toISOString() });
  const g = groupByDay([e(15, 9), e(15, 14), e(18, 8)]);
  expect(g.map((x) => x.events.map((y) => y._id))).toEqual([['15-9', '15-14'], ['18-8']]);
  expect(formatTime(g[1].date)).toBe('08:00');
});
