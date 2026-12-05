import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { Head, STATUS, fmtDate, kindLabel, sevLabel, statusLabel } from './safetyUi.jsx'

function Item({ r, open, onToggle, onSaved }) {
  const [status, setStatus] = useState(r.status)
  const [note, setNote] = useState(r.staff_note ?? '')
  const [reply, setReply] = useState(r.reply ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function save() {
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('incident_update', { p_id: r.id, p_status: status, p_note: note, p_reply: reply })
    setBusy(false)
    if (error) return setErr('บันทึกไม่สำเร็จ')
    onSaved()
  }

  return (
    <article className={`sf-row sev-${r.severity} ${open ? 'open' : ''}`}>
      <button className="sf-row-head" onClick={onToggle} aria-expanded={open}>
        <span className="sf-row-top">
          <b>{kindLabel(r.kind)}</b>
          <span className={`sf-st st-${r.status}`}>{statusLabel(r.status)}</span>
        </span>
        <small className="sf-meta">
          {r.severity === 3 ? '🔴 ' : r.severity === 2 ? '🟠 ' : ''}{sevLabel(r.severity)} · {fmtDate(r.created_at)}
          {' · '}{r.is_anon ? 'ไม่ระบุตัวตน' : (r.reporter_name || 'ระบุตัวตน')}{r.group_name ? ` · ${r.group_name}` : ''}
        </small>
      </button>

      {open && (
        <div className="sf-detail">
          <p className="sf-desc">{r.description}</p>
          <dl className="sf-dl">
            {r.place && (<><dt>สถานที่</dt><dd>{r.place}</dd></>)}
            {r.occurred_on && (<><dt>วันที่เกิดเหตุ</dt><dd>{new Date(r.occurred_on).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}</dd></>)}
            {r.involved && (<><dt>ผู้เกี่ยวข้อง</dt><dd>{r.involved}</dd></>)}
            <dt>ส่งถึง</dt><dd>{r.route === 'teacher_admin' ? 'ครูกลุ่ม + ผู้ดูแลส่วนกลาง' : 'ผู้ดูแลส่วนกลางเท่านั้น'}</dd>
          </dl>
          {r.is_anon && <p className="sf-hint">ผู้แจ้งไม่ระบุตัวตน ระบบไม่มีข้อมูลว่าเป็นใคร กรุณาอย่าพยายามสืบหาตัวผู้แจ้ง</p>}

          <h5>สถานะ</h5>
          <div className="cx-chips">
            {STATUS.map((s) => (
              <button type="button" key={s.k} className={`cx-chip ${status === s.k ? 'on' : ''}`} onClick={() => setStatus(s.k)}>{s.t}</button>
            ))}
          </div>

          <h5>บันทึกภายใน <small>(เห็นเฉพาะผู้ดูแล)</small></h5>
          <textarea className="sf-ta" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder="สิ่งที่ทำไปแล้ว นัดหมาย ข้อสังเกต" />

          <h5>ข้อความถึงผู้แจ้ง <small>(ผู้แจ้งจะเห็น)</small></h5>
          <textarea className="sf-ta" maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)}
            placeholder="เช่น ครูรับเรื่องแล้ว จะดูแลเรื่องนี้ ไม่ต้องกังวล (อย่าใส่ข้อมูลที่ระบุตัวบุคคลอื่น)" />

          <button className="cx-cta small" onClick={save} disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
          {err && <p className="cx-err">{err}</p>}
        </div>
      )}
    </article>
  )
}

export default function SafetyInbox({ profile, onBack }) {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState('open')
  const [openId, setOpenId] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('incident_staff_list')
    if (error) { setErr('โหลดไม่สำเร็จ'); return }
    setErr(''); setRows(data ?? [])
    window.dispatchEvent(new Event('incident-changed'))
  }, [])
  useEffect(() => { load() }, [load])

  const shown = (rows ?? []).filter((r) => filter === 'all' || (filter === 'open' ? r.status !== 'closed' : r.status === filter))
  const admin = profile.role === 'admin'

  return (
    <section className="cx-new">
      <Head title="เรื่องที่ได้รับ" onBack={onBack}
        sub={admin ? 'แอดมินเห็นทุกเรื่อง' : 'เห็นเฉพาะเรื่องที่ผู้แจ้งเลือกส่งถึงครูกลุ่มของคุณ'} />
      <div className="cx-chips sf-filter">
        {[['open', 'ยังไม่ปิด'], ['new', 'รอรับเรื่อง'], ['working', 'กำลังดำเนินการ'], ['closed', 'ปิดแล้ว'], ['all', 'ทั้งหมด']].map(([k, t]) => (
          <button key={k} className={`cx-chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{t}</button>
        ))}
      </div>
      {err && <p className="cx-err">{err}</p>}
      {!rows && !err && <div className="cx-skel list"><i /><i /></div>}
      {rows && shown.length === 0 && <div className="cx-empty"><h4>ไม่มีเรื่องในหมวดนี้</h4><p>เมื่อมีรายงานใหม่ จะแจ้งเตือนให้ทราบ</p></div>}
      <div className="sf-list">
        {shown.map((r) => (
          <Item key={r.id} r={r} open={openId === r.id} onToggle={() => setOpenId(openId === r.id ? null : r.id)} onSaved={load} />
        ))}
      </div>
      <p className="sf-hint">ข้อมูลในหน้านี้เป็นความลับ ใช้เพื่อดูแลนักเรียนเท่านั้น</p>
    </section>
  )
}
