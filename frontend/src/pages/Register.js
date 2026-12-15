// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { useState } from 'react';
import { Alert, Button, Form } from 'react-bootstrap';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { errMsg } from '../api';

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  if (user) return <Navigate to="/events" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await register(
        event.currentTarget.name.value,
        event.currentTarget.email.value,
        event.currentTarget.password.value
      );
      navigate('/events');
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <>
      <h3 className="page-title">Đăng ký</h3>
      {error && <Alert variant="danger">{error}</Alert>}
      <Form onSubmit={submit} className="paper-form">
        <Form.Group className="mb-3">
          <Form.Label>Họ tên</Form.Label>
          <Form.Control name="name" required />
        </Form.Group>
        <Form.Group className="mb-3">
          <Form.Label>Email</Form.Label>
          <Form.Control name="email" type="email" required />
        </Form.Group>
        <Form.Group className="mb-3">
          <Form.Label>Mật khẩu</Form.Label>
          <Form.Control name="password" type="password" minLength={6} required />
        </Form.Group>
        <Button type="submit">Đăng ký</Button>
      </Form>
    </>
  );
}
