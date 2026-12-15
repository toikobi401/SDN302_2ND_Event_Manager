// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Spinner, Table } from 'react-bootstrap';
import api, { errMsg } from '../api';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/users');
      setUsers(data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const action = async (method, path) => {
    setError('');
    try {
      await api[method](path);
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const canDelete = (user) => {
    if (!user.lockedAt) return false;
    return Date.now() - new Date(user.lockedAt).getTime() >= 30 * 24 * 60 * 60 * 1000;
  };

  return (
    <>
      <h3>Quản lý tài khoản</h3>
      {error && <Alert variant="danger">{error}</Alert>}
      {loading ? <Spinner animation="border" /> : (
        <Table striped bordered hover responsive>
          <thead>
            <tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th></tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user._id}>
                <td>{user.name}</td>
                <td>{user.email}</td>
                <td>{user.role === 'admin' ? 'Admin' : 'User'}</td>
                <td>{user.lockedAt ? 'Đã khoá' : 'Đang hoạt động'}</td>
                <td>
                  {user.role !== 'admin' && (
                    <>
                      <Button
                        size="sm"
                        variant={user.lockedAt ? 'success' : 'warning'}
                        className="me-2"
                        onClick={() => action(user.lockedAt ? 'patch' : 'patch', `/users/${user._id}/${user.lockedAt ? 'unlock' : 'lock'}`)}
                      >
                        {user.lockedAt ? 'Mở khoá' : 'Khoá'}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={!canDelete(user)}
                        onClick={() => action('delete', `/users/${user._id}`)}
                      >
                        Xoá
                      </Button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
