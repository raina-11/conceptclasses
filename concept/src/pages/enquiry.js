import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import styled from 'styled-components';
import Navigation from '../components/common/navigation/navigation';
import Layout from '../components/common/layout/layout';
import Footer from '../components/common/footer';

// QR-code enquiry form. Writes into the portal's registrations table under a
// dedicated event (code below) so the front office reads it on the Registrations
// screen. Same public endpoint as /register; marks go in the row's note.
const API_BASE = process.env.REACT_APP_PORTAL_API_URL || '';
// One portal event per form, so staff filter Registrations by Exam.
const TRACKS = {
  neet: { code: 'qr-neet-form', title: 'NEET Enquiry Form', label: 'NEET 2026 score', tag: 'NEET 26', max: 720 },
  iit: { code: 'qr-iit-form', title: 'IIT-JEE Enquiry Form', label: 'JEE Main 2026 percentile', tag: 'JEE Main 26 %ile', max: 100 },
};
TRACKS.marathon = { code: 'marathon-10th-form', title: '10th Board Marathon Classes Registration', marathon: true };
const BOARDS = ['RBSE', 'CBSE', 'Other'];
const MEDIUMS = ['Hindi', 'English'];
const CLASSES = ['12th appearing', '12th pass / Fresher', 'Dropper'];
const pct = (v) => v !== '' && !isNaN(v) && +v >= 0 && +v <= 100;

export default function Enquiry() {
  const t = TRACKS[useParams().track] || TRACKS.neet;
  const [f, setF] = useState({ name: '', school: '', board: '', medium: '', cls: '', phone: '', tenth: '', twelfth: '', neet: '', website: '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);
  const set = (e) => { setF({ ...f, [e.target.name]: e.target.value }); setErrs({ ...errs, [e.target.name]: '' }); };

  async function submit(e) {
    e.preventDefault();
    setErr('');
    const p = {};
    if (!f.name.trim()) p.name = 'Enter the student name.';
    if (f.phone.replace(/\D/g, '').slice(-10).length !== 10) p.phone = 'Enter a 10-digit mobile number.';
    if (t.marathon) {
      if (!f.school.trim()) p.school = 'Enter the school name.';
      if (!f.board) p.board = 'Choose one.';
      if (!f.medium) p.medium = 'Choose one.';
    } else {
      if (!f.cls) p.cls = 'Choose one.';
      if (!pct(f.tenth)) p.tenth = 'Enter 10th % (0-100).';
      if (f.twelfth !== '' && !pct(f.twelfth)) p.twelfth = 'Enter 0-100, or leave blank.';
      if (f.neet !== '' && !(+f.neet >= 0 && +f.neet <= t.max)) p.neet = `Enter 0-${t.max}, or leave blank.`;
    }
    setErrs(p);
    if (Object.keys(p).length) return;
    if (!API_BASE) { setErr('Form is not available right now. Please call 0151-2240651.'); return; }

    const note = t.marathon ? `Board: ${f.board} | Medium: ${f.medium}` : [`10th: ${f.tenth}%`, f.twelfth !== '' && `12th: ${f.twelfth}%`, f.neet !== '' && `${t.tag}: ${f.neet}`]
      .filter(Boolean).join(' | ');
    setBusy(true);
    try {
      const r = await fetch(`${API_BASE}/v1/public/registrations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          eventCode: t.code,
          studentName: f.name.trim(),
          schoolName: t.marathon ? f.school.trim() : '-',
          classLabel: t.marathon ? '10th' : f.cls,
          contact: f.phone.replace(/\D/g, '').slice(-10),
          note,
          website: f.website || undefined,
        }),
      });
      if (!r.ok) {
        if (r.status === 429) setErr('Too many attempts. Wait a minute and try again.');
        else if (r.status === 404) setErr('This form is closed. Please visit the front desk.');
        else setErr('Something went wrong. Please try again.');
        return;
      }
      setDone(await r.json());
    } catch (_) {
      setErr('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const field = (name, label, props = {}, req = false) => (
    <Row>
      <label htmlFor={name}>{label}{req && <Star> *</Star>}</label>
      <input id={name} name={name} value={f[name]} onChange={set} {...props} />
      {errs[name] && <Err>{errs[name]}</Err>}
    </Row>
  );

  // Chips instead of <select>: the native popup looks different on every OS and cannot be styled.
  const pick = (name, label, opts) => (
    <Row>
      <span id={`${name}-l`} className="lbl">{label}<Star> *</Star></span>
      <Chips role="radiogroup" aria-labelledby={`${name}-l`}>
        {opts.map((c) => (
          <Chip key={c} type="button" role="radio" aria-checked={f[name] === c} $on={f[name] === c}
            onClick={() => { setF({ ...f, [name]: c }); setErrs({ ...errs, [name]: '' }); }}>{c}</Chip>
        ))}
      </Chips>
      {errs[name] && <Err>{errs[name]}</Err>}
    </Row>
  );

  return (
    <Layout>
      <Navigation />
      <Wrap>
        <Card>
          {done ? (
            <>
              <h2>Thank you, {done.studentName}</h2>
              <p>Your details are with us. Our counsellor will call you soon.</p>
            </>
          ) : (
            <form onSubmit={submit} noValidate>
              <h2>{t.title}</h2>
              {field('name', 'Student name', { autoComplete: 'name' }, true)}
              {t.marathon ? (
                <>
                  {field('school', 'School name', { autoComplete: 'organization' }, true)}
                  {pick('board', 'Board', BOARDS)}
                  {pick('medium', 'Medium', MEDIUMS)}
                  {field('phone', 'Contact number', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel', maxLength: 14 }, true)}
                </>
              ) : (
                <>
                {pick('cls', 'Class', CLASSES)}
                {field('phone', 'Contact number', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel', maxLength: 14 }, true)}
                {field('tenth', '10th %', { type: 'number', inputMode: 'decimal', step: 'any' }, true)}
                {field('twelfth', '12th %', { type: 'number', inputMode: 'decimal', step: 'any' })}
                {field('neet', t.label, { type: 'number', inputMode: 'decimal', step: 'any' })}
                </>
              )}
              <input name="website" value={f.website} onChange={set} tabIndex={-1} autoComplete="off"
                aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }} />
              {err && <Err>{err}</Err>}
              <Btn type="submit" disabled={busy}>{busy ? 'Submitting...' : 'Submit'}</Btn>
            </form>
          )}
        </Card>
      </Wrap>
      <Footer />
    </Layout>
  );
}

const Star = styled.span`color:#dc2626;`;
const Wrap = styled.main`min-height:100vh;background:linear-gradient(135deg,#f0fdf4 0%,#fefce8 100%);display:flex;justify-content:center;align-items:flex-start;padding:130px 16px 60px;`;
const Card = styled.div`width:100%;max-width:480px;background:#fff;border-radius:16px;box-shadow:0 4px 32px rgba(0,91,56,.12);padding:32px 28px;
  h2{text-align:center;font-size:24px;font-weight:700;color:#064e3b;margin:0 0 24px;line-height:1.25;}
  @media (max-width:480px){padding:24px 18px;h2{font-size:21px;}}`;
const Row = styled.div`margin-bottom:16px;display:flex;flex-direction:column;gap:6px;
  label,.lbl{font-size:14px;font-weight:600;color:#374151;}
  input,select{padding:12px;border:1px solid #d1d5db;border-radius:8px;font-size:16px;background:#fff;}
  input:focus,select:focus{outline:none;border-color:#15803d;box-shadow:0 0 0 3px rgba(21,128,61,.15);}`;
const Err = styled.span`color:#dc2626;font-size:13px;`;
const Btn = styled.button`width:100%;margin-top:8px;padding:14px;border:0;border-radius:10px;background:#15803d;color:#fff;font-size:16px;font-weight:600;cursor:pointer;&:hover{background:#166534;}&:disabled{opacity:.6;cursor:default;}`;
const Chips = styled.div`display:flex;flex-wrap:wrap;gap:8px;`;
const Chip = styled.button`flex:1 1 auto;min-width:80px;padding:12px 14px;border-radius:10px;font-size:16px;font-weight:600;cursor:pointer;font-family:inherit;
  border:1px solid ${(p) => (p.$on ? '#15803d' : '#d1d5db')};background:${(p) => (p.$on ? '#15803d' : '#fff')};color:${(p) => (p.$on ? '#fff' : '#374151')};
  &:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(21,128,61,.25);}`;
