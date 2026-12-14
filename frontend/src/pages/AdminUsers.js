// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { useEffect, useState } from 'react';
import { Alert, Button, Spinner, Table } from 'react-bootstrap';
import { errMsg } from '../api';
import { deleteUser, listUsers, lockUser, mockNow, unlockUser } from '../mocks/api';
import ConfirmModal from '../components/ConfirmModal';
import PageHeader from '../components/PageHeader';
import { formatDate } from '../dateUtils';

const DAY = 864e5;

export default function AdminUsers() {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    // TODO(TV1): GET /api/users
    listUsers().then(setUsers, (err) => setError(errMsg(err)));
  }, [tick]);

  const act = (fn) => async () => {
    setError('');
    try { await fn(); setTick((t) => t + 1); } catch (err) { setError(errMsg(err)); }
  };
  const daysLeft = (u) => Math.ceil(30 - (mockNow() - new Date(u.lockedAt)) / DAY); // BR-30, BR-43; TODO(TV1): dùng new Date()
  const locked = users ? users.filter((u) => u.lockedAt).length : 0;

  return (
    <>
      <PageHeader title="Quản lý tài khoản" sub={users && `${users.length} tài khoản · ${locked} đang bị khoá`} />
      <Alert variant="info">Tài khoản bị khoá không đăng nhập được. Chỉ xoá được tài khoản đã khoá từ 30 ngày; khi xoá, sự kiện người đó tạo và các lượt đăng ký của họ cũng bị xoá.</Alert>
      {error && <Alert variant="danger">{error}</Alert>}
      {!users ? <Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner> : (
        <div className="sheet" style={{ overflowX: 'auto' }}>
          <Table responsive={false} style={{ minWidth: 860 }}>
            <thead><tr><th scope="col">Tên</th><th scope="col">Email</th><th scope="col">Vai trò</th><th scope="col">Trạng thái</th><th scope="col" className="text-end">Thao tác</th></tr></thead>
            <tbody>
              {users.map((u) => {
                const left = u.lockedAt ? daysLeft(u) : null;
                return (
                  <tr key={u._id}>
                    <td className="fw-semibold">{u.name}</td>
                    <td>{u.email}</td>
                    <td><span className={`cap ${u.role === 'admin' ? 'cap-ink' : ''}`}>{u.role === 'admin' ? 'Admin' : 'User'}</span></td>
                    <td>{u.lockedAt ? <span className="cap" style={{ color: 'var(--danger)' }}>Bị khoá từ <span className="mono">{formatDate(u.lockedAt)}</span></span> : <span className="cap cap-ink">Hoạt động</span>}</td>
                    <td className="text-end">
                      {u.role === 'admin' ? <span className="text-ink-2">Không có</span> : (
                        <div className="d-flex gap-2 justify-content-end">
                          {/* TODO(TV1): PATCH /api/users/:id/lock và /unlock (BR-42) */}
                          {u.lockedAt
                            ? <Button size="sm" variant="outline-dark" onClick={act(() => unlockUser(u._id))}>Mở khoá</Button>
                            : <Button size="sm" variant="outline-dark" onClick={act(() => lockUser(u._id))}>Khoá</Button>}
                          {u.lockedAt && (left > 0
                            ? <Button size="sm" variant="outline-dark" disabled title="Xoá được sau 30 ngày bị khoá">Xoá · còn {left} ngày</Button>
                            : <Button size="sm" variant="outline-danger" onClick={() => setToDelete(u)}>Xoá</Button>)}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}
      <ConfirmModal
        show={!!toDelete}
        title="Xoá tài khoản?"
        body={toDelete && `Tài khoản ${toDelete.name}, các sự kiện người này tạo và mọi lượt đăng ký liên quan sẽ bị xoá. Không thể hoàn tác.`}
        confirmLabel="Xoá tài khoản"
        // TODO(TV1): DELETE /api/users/:id (BR-43, BR-44)
        onConfirm={async () => { await deleteUser(toDelete._id); setTick((t) => t + 1); }}
        onHide={() => setToDelete(null)}
      />
    </>
  );
}
