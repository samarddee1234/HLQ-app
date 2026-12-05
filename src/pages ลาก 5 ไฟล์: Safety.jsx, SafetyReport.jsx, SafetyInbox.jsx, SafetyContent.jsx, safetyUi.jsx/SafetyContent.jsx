import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { Head, Ico } from './safetyUi.jsx'

const KINDS = [
  ['tip', 'รู้ทัน'],
  ['quran', 'อัลกุรอาน'],
  ['hadith', 'ฮะดีษ'],
  ['weekly', 'หัวข้อรายสัปดาห์'],
  ['training', 'วันอบรม'],
]
const kindName = (k) => KINDS.find((x) => x[0] === k)?.[1] ?? k
const EMPTY = { id: null, kind: 'tip', title: '', body: '', source: '', sort: 0, published: true }

function Editor({ value, onCancel, onSaved }) {
  const [f, setF] = useState(value)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const needSource = f.kind === 'quran' || f.kind === 'hadith'

  async function save(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    const row = {
      kind: f.kind, title: f.title.trim(), body: f.body.trim(), source: f.source.trim() || null,
      sort: Number(f.sort) || 0, published: !!f.published, updated_at: new Date().toISOString(),
    }
    const { error } = f.id
      ? await supabase.from('safety_content').update(row).eq('id', f.id)
      : await supabase.from('safety_content').insert(row)
    setBusy(false)
    if (error) return setErr('บันทึกไม่สำเร็จ')
    onSaved()
  }

  return (
    <form className="sf-editor" onSubmit={save}>
      <h4>{f.id ? 'แก้ไขเนื้อหา' : 'เพิ่มเนื้อหา'}</h4>
      <select className="sf-input" value={f.kind} onChange={set('kind')} aria-label="หมวด">
        {KINDS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select>
      <input className="sf-input" required maxLength={200} value={f.title} onChange={set('title')} placeholder="หัวข้อ" />
      <textarea className="sf-ta tall" required maxLength={5000} value={f.body} onChange={set('body')}
        placeholder={needSource ? 'ข้อความ (ตัวบท/คำแปล) ที่ตรวจสอบแล้ว' : 'เนื้อหา'} />
      <input className="sf-input" maxLength={300} value={f.source} onChange={set('source')}
        placeholder={needSource ? 'แหล่งอ้างอิง (จำเป็น) เช่น ซูเราะฮฺ/อายะฮฺ หรือ ผู้รายงาน/เล่ม/เลขที่ และระดับความถูกต้อง' : 'แหล่งที่มา (ถ้ามี)'}
        required={needSource} />
      <div className="sf-editor-row">
        <label>ลำดับ <input className="sf-input sm" type="number" value={f.sort} onChange={set('sort')} /></label>
        <label className="sf-check"><input type="checkbox" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} /> เผยแพร่</label>
      </div>
      <div className="sf-editor-row">
        <button className="cx-cta small" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        <button type="button" className="cx-pill-btn" onClick={onCancel}>ยกเลิก</button>
      </div>
      {err && <p className="cx-err">{err}</p>}
    </form>
  )
}

export default function SafetyContent({ profile, onBack }) {
  const admin = profile.role === 'admin'
  const [rows, setRows] = useState(null)
  const [kind, setKind] = useState('all')
  const [edit, setEdit] = useState(null)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('safety_content').select('*').order('sort').order('id')
    if (error) setErr('โหลดไม่สำเร็จ'); else { setErr(''); setRows(data ?? []) }
  }, [])
  useEffect(() => { load() }, [load])

  async function remove(r) {
    if (!window.confirm(`ลบ "${r.title}" ใช่ไหม`)) return
    const { error } = await supabase.from('safety_content').delete().eq('id', r.id)
    if (error) setErr('ลบไม่สำเร็จ'); else load()
  }

  const shown = (rows ?? []).filter((r) => kind === 'all' || r.kind === kind)

  return (
    <section className="cx-new">
      <Head title="รู้ทัน" sub="ความรู้และข้อคิดเรื่องความรุนแรง จิตใจ และการอยู่ร่วมกัน" onBack={onBack} />
      <div className="cx-chips sf-filter">
        <button className={`cx-chip ${kind === 'all' ? 'on' : ''}`} onClick={() => setKind('all')}>ทั้งหมด</button>
        {KINDS.map(([k, t]) => (
          <button key={k} className={`cx-chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{t}</button>
        ))}
      </div>
      {admin && !edit && (
        <button className="cx-fab sf-add" onClick={() => setEdit({ ...EMPTY, kind: kind === 'all' ? 'tip' : kind })}>
          <Ico n="plus" size={18} /> เพิ่มเนื้อหา
        </button>
      )}
      {edit && <Editor value={edit} onCancel={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />}
      {err && <p className="cx-err">{err}</p>}
      {!rows && !err && <div className="cx-skel list"><i /><i /></div>}
      {rows && shown.length === 0 && (
        <div className="cx-empty"><h4>ยังไม่มีเนื้อหาในหมวดนี้</h4>
          <p>{admin ? 'กด "เพิ่มเนื้อหา" เพื่อใส่ตัวบทและแหล่งอ้างอิง' : 'ครูกำลังเตรียมเนื้อหา โปรดติดตามนะ'}</p></div>
      )}
      <div className="sf-list">
        {shown.map((r) => (
          <article key={r.id} className={`sf-row sf-content ${r.published ? '' : 'draft'}`}>
            <div className="sf-row-top">
              <b>{r.title}</b>
              <span className="cx-tag">{kindName(r.kind)}</span>
            </div>
            <p className="sf-body">{r.body}</p>
            {r.source && <small className="sf-meta">ที่มา: {r.source}</small>}
            {admin && (
              <div className="sf-actions">
                {!r.published && <span className="cx-tag soft">ฉบับร่าง</span>}
                <button className="cx-pill-btn" onClick={() => setEdit(r)}><Ico n="edit" size={14} /> แก้ไข</button>
                <button className="cx-pill-btn danger" onClick={() => remove(r)}><Ico n="trash" size={14} /> ลบ</button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}
