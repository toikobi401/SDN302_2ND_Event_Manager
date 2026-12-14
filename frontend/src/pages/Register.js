// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { errMsg } from '../api';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    // register() trong AuthContext gọi POST /api/auth/register (BR-04, BR-05, đã nối API thật)
    try { await register(form.name, form.email, form.password); navigate('/events', { replace: true }); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="d-flex justify-content-center pt-3">
      <Form onSubmit={submit} className="sheet sheet-top p-4 d-flex flex-column gap-3" style={{ width: 440, maxWidth: '100%' }}>
        <h1 className="mb-0" style={{ fontSize: 25, fontWeight: 700 }}>Tạo tài khoản</h1>
        {error && <Alert variant="danger" className="mb-0">{error}</Alert>}
        <Form.Group controlId="reg-name"><Form.Label>Họ tên</Form.Label><Form.Control value={form.name} onChange={set('name')} placeholder="Nguyễn Văn A" required autoComplete="name" /></Form.Group>
        <Form.Group controlId="reg-email"><Form.Label>Email</Form.Label><Form.Control type="email" value={form.email} onChange={set('email')} placeholder="ban@example.com" required autoComplete="email" /></Form.Group>
        <Form.Group controlId="reg-pw"><Form.Label>Mật khẩu</Form.Label><Form.Control type="password" value={form.password} onChange={set('password')} minLength={6} required autoComplete="new-password" /><Form.Text>Ít nhất 6 ký tự.</Form.Text></Form.Group>
        <Button type="submit" variant="primary" disabled={busy} style={{ minHeight: 44 }}>Tạo tài khoản</Button>
        <p className="mb-0 text-center text-ink-2" style={{ fontSize: 14 }}>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
      </Form>
    </div>
  );
}
