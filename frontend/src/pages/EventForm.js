// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
// Dùng chung cho /events/new và /events/:id/edit. Khoá trường theo BR-21, BR-22, BR-26; nút Đóng đăng ký (BR-23).
// API thật nối 15/12/2026 (TV3 viết hộ).
import { useEffect, useState } from 'react';
import { Alert, Button, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { assetUrl, errMsg } from '../api';
import { useCategories } from '../CategoriesContext';
import { useAuth } from '../AuthContext';
import ConfirmModal from '../components/ConfirmModal';
import { StatusTag } from '../components/EventBits';
import PageHeader from '../components/PageHeader';
import { formatShort, fromLocalInput, toLocalInput } from '../dateUtils';

const PLATFORMS = ['Zoom', 'Google Meet', 'Microsoft Teams', 'Khác']; // khớp PLATFORMS ở backend/constants/categories.js (backend kiểm tra enum)
const TIMES = ['startTime', 'endTime', 'regOpenAt', 'regCloseAt'];

const MAX_COVER = 2 * 1024 * 1024;
const EMPTY_ONLINE = { platform: 'Zoom', link: '', meetingId: '', password: '', guide: '' };

const blank = () => ({
  title: '', category: '', description: '', startTime: '', endTime: '', mode: 'offline', location: '',
  online: { ...EMPTY_ONLINE }, regOpenAt: toLocalInput(new Date()), regCloseAt: '', capacity: '',
});
const fromEvent = (e) => ({
  title: e.title, category: e.category, description: e.description || '', mode: e.mode, location: e.location || '',
  online: { ...EMPTY_ONLINE, ...(e.online || {}) }, capacity: String(e.capacity),
  startTime: toLocalInput(e.startTime), endTime: toLocalInput(e.endTime), regOpenAt: toLocalInput(e.regOpenAt), regCloseAt: toLocalInput(e.regCloseAt),
});

// Multipart: ảnh ở trường "cover", thông tin online dạng online[link]… (backend dùng multer).
function toFormData(body, cover) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(body)) if (k !== 'online' && v !== undefined) fd.append(k, v);
  if (body.mode === 'online') for (const [k, v] of Object.entries(body.online)) fd.append(`online[${k}]`, v ?? '');
  if (cover) fd.append('cover', cover);
  return fd;
}

function Section({ title, sub, first, children }) {
  return (
    <section className={`py-4 ${first ? '' : 'rule-top'}`}>
      <h2 className="cap cap-ink mb-1">{title}</h2>
      {sub && <p className="form-text mt-0 mb-3">{sub}</p>}
      <div className="d-flex flex-column gap-3 mt-2">{children}</div>
    </section>
  );
}

export default function EventForm() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [form, setForm] = useState(blank);
  const { categories } = useCategories();
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cover, setCover] = useState(null);
  const [preview, setPreview] = useState('');
  const [coverError, setCoverError] = useState('');
  const [confirm, setConfirm] = useState(null); // 'close' | 'delete'

  useEffect(() => {
    if (!id) return;
    // Người tạo / admin nhận đủ thông tin online (BR-16)
    api.get(`/public/events/${id}`).then(({ data: e }) => e).then((e) => { setEvent(e); setForm(fromEvent(e)); }, (err) => setLoadError(errMsg(err)));
  }, [id]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  if (loadError) return <Alert variant="danger">{loadError}</Alert>;
  if (!user || (id && !event)) return <div className="py-5 text-center"><Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner></div>;
  if (id && event.createdBy._id !== user._id && user.role !== 'admin') {
    return <Alert variant="danger">Bạn không có quyền sửa sự kiện này. Chỉ người tạo sự kiện hoặc admin được sửa (BR-12).</Alert>;
  }

  const now = new Date();
  const started = !!event && now >= new Date(event.startTime); // BR-26
  const opened = !!event && now >= new Date(event.regOpenAt); // BR-21
  const set = (k) => (ev) => setForm((f) => ({ ...f, [k]: ev.target.value }));
  const setOnline = (k) => (ev) => setForm((f) => ({ ...f, online: { ...f.online, [k]: ev.target.value } }));

  const pickCover = (ev) => {
    const file = ev.target.files[0];
    setCoverError('');
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setCoverError('Ảnh bìa phải là JPG hoặc PNG'); ev.target.value = ''; return; }
    if (file.size > MAX_COVER) { setCoverError('Ảnh bìa tối đa 2 MB'); ev.target.value = ''; return; }
    setCover(file);
    setPreview(URL.createObjectURL(file));
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setError(''); setSaving(true);
    const body = { ...form, capacity: form.capacity };
    const orig = event && fromEvent(event);
    for (const k of TIMES) {
      // Ô datetime-local chỉ tới phút: mốc không đổi thì không gửi, kẻo bị coi là sửa Mở ĐK / lùi Đóng ĐK (BR-21, BR-22)
      if (orig && form[k] === orig[k]) delete body[k]; else body[k] = fromLocalInput(form[k]);
    }
    try {
      const fd = toFormData(body, cover);
      const { data: saved } = id ? await api.put(`/events/${id}`, fd) : await api.post('/events', fd);
      navigate(`/events/${saved._id}`);
    } catch (err) {
      setError(errMsg(err));
      window.scrollTo?.(0, 0);
    } finally {
      setSaving(false);
    }
  };

  const closeNow = async () => {
    const { data: e } = await api.post(`/events/${id}/close`); // BR-23
    setEvent(e);
    setForm((f) => ({ ...f, regCloseAt: toLocalInput(e.regCloseAt) }));
  };
  const remove = async () => {
    await api.delete(`/events/${id}`); // BR-15
    navigate('/my-schedule');
  };

  const canClose = !!event && ['open', 'full'].includes(event.status);

  return (
    <>
      <PageHeader title={id ? 'Sửa sự kiện' : 'Tạo sự kiện'} sub={id ? `Sự kiện “${event.title}”.` : 'Điền thông tin, bấm Tạo sự kiện để đăng lên lịch chung.'} />
      {error && <Alert variant="danger">{error}</Alert>}
      {started && <Alert variant="warning">Sự kiện đã bắt đầu nên không sửa được nữa, chỉ xem hoặc xoá (BR-26).</Alert>}
      {event?.status === 'closed' && !started && (
        <Alert variant="warning">Đăng ký đã đóng lúc <span className="mono">{formatShort(event.regCloseAt)}</span>. Gia hạn thời điểm đóng đăng ký (muộn nhất <span className="mono">{formatShort(event.startTime)}</span>) để mở lại.</Alert>
      )}

      <Row className="g-4">
        <Col lg={8}>
          <Form onSubmit={submit} noValidate>
            <fieldset disabled={started || saving}>
              <div className="sheet sheet-top px-4">
                <Section title="Thông tin chung" first>
                  <Form.Group controlId="ef-title">
                    <Form.Label>Tên sự kiện <span className="text-ink-2">*</span></Form.Label>
                    <Form.Control value={form.title} onChange={set('title')} placeholder="Ví dụ: Giải bóng đá khoa CNTT" required />
                  </Form.Group>
                  <Form.Group controlId="ef-category" style={{ maxWidth: 320 }}>
                    <Form.Label>Danh mục <span className="text-ink-2">*</span></Form.Label>
                    <Form.Select value={form.category} onChange={set('category')} required>
                      <option value="">Chọn danh mục</option>
                      {categories.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                    </Form.Select>
                  </Form.Group>
                  <Form.Group controlId="ef-desc">
                    <Form.Label>Mô tả</Form.Label>
                    <Form.Control as="textarea" rows={4} value={form.description} onChange={set('description')} placeholder="Nội dung, đối tượng tham gia, cần mang theo gì…" />
                  </Form.Group>
                </Section>

                <Section title="Thời gian" sub="Sự kiện đã bắt đầu thì không sửa được nữa.">
                  <Row className="g-3">
                    <Col sm={6}><Form.Group controlId="ef-start"><Form.Label>Bắt đầu <span className="text-ink-2">*</span></Form.Label><Form.Control type="datetime-local" value={form.startTime} onChange={set('startTime')} required /></Form.Group></Col>
                    <Col sm={6}><Form.Group controlId="ef-end"><Form.Label>Kết thúc <span className="text-ink-2">*</span></Form.Label><Form.Control type="datetime-local" value={form.endTime} onChange={set('endTime')} required /></Form.Group></Col>
                  </Row>
                </Section>

                <Section title="Hình thức và địa điểm">
                  <fieldset>
                    <legend className="form-label">Hình thức <span className="text-ink-2">*</span></legend>
                    <div className="d-flex gap-4">
                      <Form.Check type="radio" id="ef-offline" name="mode" label="Trực tiếp" checked={form.mode === 'offline'} onChange={() => setForm((f) => ({ ...f, mode: 'offline' }))} />
                      <Form.Check type="radio" id="ef-online" name="mode" label="Online" checked={form.mode === 'online'} onChange={() => setForm((f) => ({ ...f, mode: 'online' }))} />
                    </div>
                  </fieldset>
                  {form.mode === 'offline' ? (
                    <Form.Group controlId="ef-location"><Form.Label>Địa điểm <span className="text-ink-2">*</span></Form.Label><Form.Control value={form.location} onChange={set('location')} placeholder="Ví dụ: Hội trường A" /></Form.Group>
                  ) : (
                    <div className="d-flex flex-column gap-3 p-3" style={{ background: 'var(--paper)', border: '1px solid var(--rule)', borderRadius: 'var(--r)' }}>
                      <Row className="g-3">
                        <Col sm={4}><Form.Group controlId="ef-platform"><Form.Label>Nền tảng <span className="text-ink-2">*</span></Form.Label><Form.Select value={form.online.platform} onChange={setOnline('platform')}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</Form.Select></Form.Group></Col>
                        <Col sm={8}><Form.Group controlId="ef-link"><Form.Label>Link cuộc họp <span className="text-ink-2">*</span></Form.Label><Form.Control type="url" value={form.online.link} onChange={setOnline('link')} placeholder="https://zoom.us/j/…" /></Form.Group></Col>
                        <Col sm={6}><Form.Group controlId="ef-mid"><Form.Label>Meeting ID</Form.Label><Form.Control value={form.online.meetingId} onChange={setOnline('meetingId')} placeholder="Ví dụ: 845 2231 9907" /></Form.Group></Col>
                        <Col sm={6}><Form.Group controlId="ef-pw"><Form.Label>Mật khẩu cuộc họp</Form.Label><Form.Control value={form.online.password} onChange={setOnline('password')} autoComplete="off" placeholder="Nếu có" /></Form.Group></Col>
                      </Row>
                      <Form.Group controlId="ef-guide"><Form.Label>Hướng dẫn tham gia</Form.Label><Form.Control as="textarea" rows={2} value={form.online.guide} onChange={setOnline('guide')} placeholder="Ví dụ: vào trước 5 phút, đổi tên hiển thị thành họ tên thật" /></Form.Group>
                      <Form.Text>Hướng dẫn hiện cho người đã đăng ký ngay; link, Meeting ID và mật khẩu chỉ hiện cho họ khi sự kiện đang diễn ra. Bạn và admin luôn thấy (BR-49).</Form.Text>
                    </div>
                  )}
                </Section>

                <Section title="Đăng ký" sub="Thứ tự: Mở đăng ký < Đóng đăng ký ≤ Bắt đầu < Kết thúc.">
                  <Row className="g-3">
                    <Col sm={6}>
                      <Form.Group controlId="ef-open">
                        <Form.Label>Mở đăng ký <span className="text-ink-2">*</span></Form.Label>
                        <Form.Control type="datetime-local" value={form.regOpenAt} onChange={set('regOpenAt')} disabled={opened} />
                        <Form.Text>{opened ? `Đăng ký đã mở từ ${formatShort(event.regOpenAt)} nên không sửa được (BR-21).` : 'Mặc định là lúc tạo (mở ngay). Có thể hẹn giờ mở.'}</Form.Text>
                      </Form.Group>
                    </Col>
                    <Col sm={6}>
                      <Form.Group controlId="ef-close">
                        <Form.Label>Đóng đăng ký <span className="text-ink-2">*</span></Form.Label>
                        <Form.Control type="datetime-local" value={form.regCloseAt} onChange={set('regCloseAt')}
                          min={event ? toLocalInput(event.regCloseAt) : form.regOpenAt || undefined} max={form.startTime || undefined} />
                        <Form.Text>{event
                          ? `Chỉ được gia hạn: chọn mốc sau ${formatShort(event.regCloseAt)}, muộn nhất đúng giờ bắt đầu. Gia hạn sang mốc sau hiện tại = mở lại đăng ký (BR-22, BR-24).`
                          : 'Sau giờ mở, muộn nhất đúng giờ bắt đầu sự kiện. Sau khi tạo chỉ được gia hạn; muốn đóng sớm thì dùng nút Đóng đăng ký.'}</Form.Text>
                      </Form.Group>
                    </Col>
                  </Row>
                  <Form.Group controlId="ef-capacity" style={{ maxWidth: 320 }}>
                    <Form.Label>Số chỗ tối đa <span className="text-ink-2">*</span></Form.Label>
                    <Form.Control type="number" min={event ? Math.max(1, event.registeredCount) : 1} value={form.capacity} onChange={set('capacity')} placeholder="Ví dụ: 50" />
                    <Form.Text>{event ? `Không được nhỏ hơn ${event.registeredCount}, số người đã đăng ký (BR-14).` : 'Ít nhất 1.'}</Form.Text>
                  </Form.Group>
                  {event && (
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-3 rule-top">
                      <span className="d-inline-flex align-items-center gap-2" style={{ fontSize: 14 }}>Trạng thái: <StatusTag status={event.status} /></span>
                      <span className="d-inline-flex align-items-center gap-2">
                        {!canClose && <span className="form-text">Chỉ dùng khi đăng ký đang mở</span>}
                        <Button variant="outline-dark" type="button" disabled={!canClose} onClick={() => setConfirm('close')}>Đóng đăng ký ngay</Button>
                      </span>
                    </div>
                  )}
                </Section>

                <Section title="Ảnh bìa" sub="JPG hoặc PNG, tối đa 2 MB. Không có ảnh thì dùng nền màu theo danh mục.">
                  {(preview || event?.coverUrl) && (
                    <img src={preview || assetUrl(event.coverUrl)} alt="Xem trước ảnh bìa" style={{ maxWidth: 320, border: '1px solid var(--rule)', borderRadius: 'var(--r)' }} />
                  )}
                  <Form.Group controlId="ef-cover">
                    <Form.Label>{event?.coverUrl ? 'Đổi ảnh bìa' : 'Chọn ảnh bìa'}</Form.Label>
                    <Form.Control type="file" accept="image/png,image/jpeg" onChange={pickCover} isInvalid={!!coverError} />
                    <Form.Control.Feedback type="invalid">{coverError}</Form.Control.Feedback>
                  </Form.Group>
                </Section>
              </div>

              <div className="d-flex justify-content-end gap-2 mt-3">
                <Button variant="outline-dark" as={Link} to={id ? `/events/${id}` : '/my-schedule'}>Huỷ</Button>
                <Button variant="primary" type="submit">{saving ? 'Đang lưu…' : id ? 'Lưu thay đổi' : 'Tạo sự kiện'}</Button>
              </div>
            </fieldset>
          </Form>
        </Col>

        <Col lg={4}>
          {event ? (
            <div className="d-flex flex-column gap-3">
              <section className="sheet p-3">
                <h2 className="cap cap-ink mb-2">Người tham gia</h2>
                <div className="mono" style={{ fontSize: 32, fontWeight: 600, lineHeight: 1 }}>{event.registeredCount} <span className="text-ink-2" style={{ fontSize: 16, fontFamily: 'var(--sans)', fontWeight: 400 }}>/ {event.capacity} chỗ</span></div>
                <Link to={`/events/${id}/participants`} className="d-inline-block mt-2" style={{ fontSize: 14 }}>Xem danh sách người tham gia</Link>
                <p className="form-text mb-0 mt-2">Đổi giờ sự kiện được, miễn giờ bắt đầu mới vẫn sau thời điểm đóng đăng ký. Nhớ báo cho người tham gia.</p>
              </section>
              <section className="sheet p-3" style={{ borderColor: 'var(--danger)' }}>
                <h2 className="cap mb-2" style={{ color: 'var(--danger)' }}>Xoá sự kiện</h2>
                <p className="form-text mb-2">Xoá cả <span className="mono">{event.registeredCount}</span> lượt đăng ký. Không thể hoàn tác.</p>
                <Button variant="outline-danger" onClick={() => setConfirm('delete')}>Xoá sự kiện</Button>
              </section>
            </div>
          ) : (
            <section className="sheet p-3" style={{ fontSize: 14 }}>
              <h2 className="cap cap-ink mb-2">Lưu ý</h2>
              <ul className="mb-0 ps-3 d-flex flex-column gap-1">
                <li>Kết thúc phải sau bắt đầu.</li>
                <li>Mở đăng ký &lt; Đóng đăng ký ≤ giờ bắt đầu.</li>
                <li>Sau khi tạo: Đóng đăng ký chỉ được gia hạn; đóng sớm bằng nút riêng.</li>
                <li>Sự kiện đã bắt đầu thì không sửa được nữa.</li>
              </ul>
            </section>
          )}
        </Col>
      </Row>

      {event && (
        <>
          <ConfirmModal show={confirm === 'close'} title="Đóng đăng ký ngay?" confirmLabel="Đóng đăng ký" onHide={() => setConfirm(null)} onConfirm={closeNow}
            body={`“${event.title}” sẽ ngừng nhận đăng ký từ bây giờ. ${event.registeredCount} người đã đăng ký vẫn giữ chỗ. Muốn mở lại thì gia hạn thời điểm đóng đăng ký.`} />
          <ConfirmModal show={confirm === 'delete'} title="Xoá sự kiện?" confirmLabel="Xoá sự kiện" onHide={() => setConfirm(null)} onConfirm={remove}
            body={`“${event.title}” và ${event.registeredCount} lượt đăng ký của nó sẽ bị xoá. Không thể hoàn tác.`} />
        </>
      )}
    </>
  );
}
