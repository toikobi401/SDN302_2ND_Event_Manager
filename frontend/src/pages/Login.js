// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { errMsg } from '../api';

// TODO(TV1): xoá khối tài khoản demo khi bỏ mockup
const DEMO = [['admin@example.com', 'admin123', 'Admin'], ['an@example.com', '123456', 'An'], ['binh@example.com', '123456', 'Bình'], ['chi@example.com', '123456', 'Chi'], ['dung@example.com', '123456', 'Dũng (bị khoá)']];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from || '/events';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    // login() trong AuthContext gọi POST /api/auth/login (đã nối API thật)
    try { await login(email, password); navigate(from, { replace: true }); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  return (
    <div className="d-flex flex-wrap gap-4 justify-content-center pt-3">
      <Form onSubmit={submit} className="sheet sheet-top p-4 d-flex flex-column gap-3" style={{ width: 440, maxWidth: '100%' }}>
        <h1 className="mb-0" style={{ fontSize: 25, fontWeight: 700 }}>Đăng nhập</h1>
        {error && <Alert variant="danger" className="mb-0">{error}</Alert>}
        <Form.Group controlId="login-email"><Form.Label>Email</Form.Label><Form.Control type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></Form.Group>
        <Form.Group controlId="login-pw"><Form.Label>Mật khẩu</Form.Label><Form.Control type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></Form.Group>
        <Button type="submit" variant="primary" disabled={busy} style={{ minHeight: 44 }}>Đăng nhập</Button>
        <p className="mb-0 text-center text-ink-2" style={{ fontSize: 14 }}>Chưa có tài khoản? <Link to="/register">Tạo tài khoản</Link></p>
      </Form>
      <section className="sheet p-4" style={{ width: 320, maxWidth: '100%' }} aria-labelledby="demo-title">
        <h2 id="demo-title" className="cap cap-ink mb-2">Tài khoản demo (mockup)</h2>
        <p className="text-ink-2" style={{ fontSize: 14 }}>Bấm để điền nhanh. Xem thêm trong README.</p>
        <div className="d-flex flex-column gap-2">
          {DEMO.map(([em, pw, label]) => (
            <Button key={em} size="sm" variant="outline-dark" className="justify-content-between" onClick={() => { setEmail(em); setPassword(pw); }}>
              <span>{label}</span><span className="mono text-ink-2" style={{ fontWeight: 500 }}>{em}</span>
            </Button>
          ))}
        </div>
      </section>
    </div>
  );
}
