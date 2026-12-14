// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { useAuth } from '../AuthContext';
import api, { errMsg } from '../api';
import { initials } from '../components/AppNav';
import PageHeader from '../components/PageHeader';
import { formatDate } from '../dateUtils';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', again: '' });
  const [msg, setMsg] = useState({ info: null, pw: null });

  const saveInfo = async (e) => {
    e.preventDefault();
    // PATCH /api/auth/me { name } (BR-09)
    try { setUser((await api.patch('/auth/me', { name })).data); setMsg({ ...msg, info: { ok: 'Đã lưu họ tên mới.' } }); } catch (err) { setMsg({ ...msg, info: { err: errMsg(err) } }); }
  };
  const savePw = async (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.again) { setMsg({ ...msg, pw: { err: 'Mật khẩu nhập lại không khớp' } }); return; }
    // PATCH /api/auth/password { currentPassword, newPassword, confirmPassword } (BR-09)
    try {
      await api.patch('/auth/password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword, confirmPassword: pw.again });
      setPw({ currentPassword: '', newPassword: '', again: '' });
      setMsg({ ...msg, pw: { ok: 'Đã đổi mật khẩu.' } });
    } catch (err) { setMsg({ ...msg, pw: { err: errMsg(err) } }); }
  };
  const note = (m) => m && <Alert variant={m.err ? 'danger' : 'success'} className="mb-0">{m.err || m.ok}</Alert>;
  const setP = (k) => (e) => setPw({ ...pw, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Hồ sơ cá nhân" />
      <div className="d-flex flex-wrap gap-4 align-items-start">
        <Form onSubmit={saveInfo} className="sheet sheet-top p-4 d-flex flex-column gap-3" style={{ flex: '1 1 420px', minWidth: 0 }}>
          <h2 className="cap cap-ink mb-0">Thông tin tài khoản</h2>
          {note(msg.info)}
          <div className="d-flex align-items-center gap-3">
            <span className="avatar" style={{ width: 56, height: 56, fontSize: 20 }}>{initials(user.name)}</span>
            <div><b>{user.name}</b><div className="text-ink-2" style={{ fontSize: 14 }}>{user.role === 'admin' ? 'Admin' : 'Người dùng'}{user.createdAt && <> · tham gia từ <span className="mono">{formatDate(user.createdAt)}</span></>}</div></div>
          </div>
          <Form.Group controlId="pf-name"><Form.Label>Họ tên</Form.Label><Form.Control value={name} onChange={(e) => setName(e.target.value)} required /></Form.Group>
          <Form.Group controlId="pf-email"><Form.Label>Email</Form.Label><Form.Control value={user.email} readOnly /><Form.Text>Email dùng để đăng nhập, không đổi được.</Form.Text></Form.Group>
          <div className="text-end"><Button type="submit" variant="primary">Lưu thay đổi</Button></div>
        </Form>
        <Form onSubmit={savePw} className="sheet sheet-top p-4 d-flex flex-column gap-3" style={{ flex: '1 1 420px', minWidth: 0 }}>
          <h2 className="cap cap-ink mb-0">Đổi mật khẩu</h2>
          {note(msg.pw)}
          <Form.Group controlId="pf-old"><Form.Label>Mật khẩu hiện tại</Form.Label><Form.Control type="password" value={pw.currentPassword} onChange={setP('currentPassword')} required autoComplete="current-password" /></Form.Group>
          <Form.Group controlId="pf-new"><Form.Label>Mật khẩu mới</Form.Label><Form.Control type="password" value={pw.newPassword} onChange={setP('newPassword')} required minLength={6} autoComplete="new-password" /><Form.Text>Ít nhất 6 ký tự, khác mật khẩu hiện tại.</Form.Text></Form.Group>
          <Form.Group controlId="pf-again"><Form.Label>Nhập lại mật khẩu mới</Form.Label><Form.Control type="password" value={pw.again} onChange={setP('again')} required autoComplete="new-password" /></Form.Group>
          <div className="text-end"><Button type="submit" variant="outline-dark">Đổi mật khẩu</Button></div>
        </Form>
      </div>
    </>
  );
}
