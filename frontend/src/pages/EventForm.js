// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
import { useEffect, useState } from 'react';
import { Alert, Button, Col, Form, Row, Spinner } from 'react-bootstrap';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { toLocalInput } from '../dateUtils';

const CATEGORIES = ['Hội thảo', 'Workshop', 'Thể thao', 'Nghệ thuật', 'Tình nguyện', 'Khác'];
const PLATFORMS = ['Zoom', 'Google Meet', 'Microsoft Teams', 'Khác'];

function initialValues() {
  const now = new Date();
  const start = new Date(now.getTime() + 24 * 3600e3);
  const end = new Date(now.getTime() + 26 * 3600e3);
  const close = new Date(now.getTime() + 23 * 3600e3);
  return {
    title: '',
    description: '',
    category: 'Hội thảo',
    startTime: toLocalInput(start),
    endTime: toLocalInput(end),
    regOpenAt: toLocalInput(now),
    regCloseAt: toLocalInput(close),
    mode: 'offline',
    location: '',
    capacity: 50,
    onlinePlatform: 'Zoom',
    onlineLink: '',
    meetingId: '',
    password: '',
    guide: '',
  };
}

export default function EventForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [values, setValues] = useState(initialValues);
  const [cover, setCover] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(id));

  useEffect(() => {
    if (!id) return;
    api.get(`/events/${id}`)
      .then(({ data }) => setValues({
        ...initialValues(),
        title: data.title,
        description: data.description || '',
        category: data.category,
        startTime: toLocalInput(data.startTime),
        endTime: toLocalInput(data.endTime),
        regOpenAt: toLocalInput(data.regOpenAt),
        regCloseAt: toLocalInput(data.regCloseAt),
        mode: data.mode,
        location: data.location || '',
        capacity: data.capacity,
        onlinePlatform: data.online?.platform || 'Zoom',
        onlineLink: data.online?.link || '',
        meetingId: data.online?.meetingId || '',
        password: data.online?.password || '',
        guide: data.online?.guide || '',
      }))
      .catch((err) => setError(errMsg(err)))
      .finally(() => setLoading(false));
  }, [id]);

  const change = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    const form = new FormData();
    const fields = [
      'title', 'description', 'category', 'startTime', 'endTime',
      'regOpenAt', 'regCloseAt', 'mode', 'location', 'capacity',
    ];
    fields.forEach((key) => form.append(key, values[key]));
    if (values.mode === 'online') {
      form.append('online.platform', values.onlinePlatform);
      form.append('online.link', values.onlineLink);
      form.append('online.meetingId', values.meetingId);
      form.append('online.password', values.password);
      form.append('online.guide', values.guide);
    }
    if (cover) form.append('cover', cover);

    try {
      if (id) await api.put(`/events/${id}`, form);
      else await api.post('/events', form);
      navigate('/events');
    } catch (err) {
      setError(errMsg(err));
    }
  };

  if (loading) return <Spinner animation="border" />;

  return (
    <>
      <h3 className="page-title">{id ? 'Sửa sự kiện' : 'Tạo sự kiện'}</h3>
      {error && <Alert variant="danger">{error}</Alert>}
      <Form onSubmit={submit} className="paper-form">
        <Form.Group className="mb-3">
          <Form.Label>Tên sự kiện</Form.Label>
          <Form.Control name="title" value={values.title} onChange={change} required />
        </Form.Group>
        <Form.Group className="mb-3">
          <Form.Label>Mô tả</Form.Label>
          <Form.Control as="textarea" name="description" value={values.description} onChange={change} />
        </Form.Group>
        <Row>
          <Col md={6}>
            <Form.Group className="mb-3">
              <Form.Label>Danh mục</Form.Label>
              <Form.Select name="category" value={values.category} onChange={change}>
                {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group className="mb-3">
              <Form.Label>Số chỗ tối đa</Form.Label>
              <Form.Control name="capacity" type="number" min="1" value={values.capacity} onChange={change} required />
            </Form.Group>
          </Col>
        </Row>
        <Row>
          <Col md={6}>
            <Form.Group className="mb-3">
              <Form.Label>Bắt đầu</Form.Label>
              <Form.Control name="startTime" type="datetime-local" value={values.startTime} onChange={change} required />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group className="mb-3">
              <Form.Label>Kết thúc</Form.Label>
              <Form.Control name="endTime" type="datetime-local" value={values.endTime} onChange={change} required />
            </Form.Group>
          </Col>
        </Row>
        <Row>
          <Col md={6}>
            <Form.Group className="mb-3">
              <Form.Label>Mở đăng ký</Form.Label>
              <Form.Control name="regOpenAt" type="datetime-local" value={values.regOpenAt} onChange={change} required />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group className="mb-3">
              <Form.Label>Đóng đăng ký</Form.Label>
              <Form.Control name="regCloseAt" type="datetime-local" value={values.regCloseAt} onChange={change} required />
            </Form.Group>
          </Col>
        </Row>
        <Form.Group className="mb-3">
          <Form.Label>Hình thức</Form.Label>
          <Form.Select name="mode" value={values.mode} onChange={change}>
            <option value="offline">Trực tiếp</option>
            <option value="online">Online</option>
          </Form.Select>
        </Form.Group>
        {values.mode === 'offline' ? (
          <Form.Group className="mb-3">
            <Form.Label>Địa điểm</Form.Label>
            <Form.Control name="location" value={values.location} onChange={change} required />
          </Form.Group>
        ) : (
          <>
            <Form.Group className="mb-3">
              <Form.Label>Nền tảng</Form.Label>
              <Form.Select name="onlinePlatform" value={values.onlinePlatform} onChange={change}>
                {PLATFORMS.map((platform) => <option key={platform}>{platform}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Link cuộc họp</Form.Label>
              <Form.Control name="onlineLink" type="url" value={values.onlineLink} onChange={change} required />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Meeting ID</Form.Label>
              <Form.Control name="meetingId" value={values.meetingId} onChange={change} />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Mật khẩu cuộc họp</Form.Label>
              <Form.Control name="password" value={values.password} onChange={change} />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Hướng dẫn tham gia</Form.Label>
              <Form.Control as="textarea" name="guide" value={values.guide} onChange={change} />
            </Form.Group>
          </>
        )}
        <Form.Group className="mb-3">
          <Form.Label>Ảnh bìa (JPG/PNG, tối đa 2 MB)</Form.Label>
          <Form.Control type="file" accept="image/jpeg,image/png" onChange={(e) => setCover(e.target.files[0])} />
        </Form.Group>
        <Button type="submit">{id ? 'Lưu thay đổi' : 'Tạo sự kiện'}</Button>
      </Form>
    </>
  );
}
