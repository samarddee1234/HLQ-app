import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { addIncidentToken, newIncidentToken, readIncidentTokens } from '../incidentTokens.js'
import { Choice, Head, Ico, KINDS, SEVERITY, fmtDate, kindLabel, statusLabel } from './safetyUi.jsx'

const PLACES = ['มัสยิด', 'หอพักชาย', 'หอพักหญิง', 'อาคารเรียนชาย', 'อาคารเรียนหญิง',  'อาคารเรียนใหม่', 'สหกรณ์', 'ออนไลน์', 'นอกโรงเรียน']
const today = () => new Date().toISOString().slice(0, 10)

/* ---------- ฟอร์มแจ้งเหตุ ---------- */
export function ReportForm({ profile, onBack, onSent }) {
  const isStudent = profile.role === 'student'
  const canTeacher = isStudent && !!profile.group_id
  const [kind, setKind] = useState('')
  const [severity, setSeverity] = useState(1)
  const [place, setPlace] = useState('')
  const [when, setWhen] = useState(today())
  const [involved, setInvolved] = useState('')
  const [desc, setDesc] = useState('')
  const [anon, setAnon] = useState(false)
  const [toTeacher, setToTeacher] = useState(canTeacher)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (!kind) return setErr('เลือกประเภทเหตุก่อนนะ')
    setBusy(true); setErr('')
    const token = anon ? newIncidentToken() : null
    if (token) addIncidentToken(token)
    const { error } = await supabase.rpc('incident_create', {
      p_kind: kind, p_severity: severity, p_place: place, p_occurred: when || null,
      p_involved: involved, p_desc: desc.trim(), p_anon: anon,
      p_route: canTeacher && toTeacher ? 'teacher_admin' : 'admin', p_token: token,
    })
    setBusy(false)
    if (error) {
      return setErr(error.message?.includes('บ่อยเกินไป') ? 'ส่งบ่อยเกินไป รอสักครู่แล้วลองใหม่นะ' : 'ส่งไม่สำเร็จ ลองใหม่อีกครั้งนะ')
    }
    onSent({ anon, severity })
  }

  return (
    <section className="cx-new">
      <Head title="แจ้งเหตุ" sub="เล่าให้เราฟัง เราจะค่อยๆ ช่วย" onBack={onBack} />
      <form onSubmit={submit}>
        <h4 className="cx-q">1 · เกิดอะไรขึ้น</h4>
        <div className="cx-chips" role="group" aria-label="ประเภทเหตุ">
          {KINDS.map((x) => (
            <button type="button" key={x.k} className={`cx-chip ${kind === x.k ? 'on' : ''}`}
              onClick={() => setKind(kind === x.k ? '' : x.k)}>{x.t}</button>
          ))}
        </div>

        <h4 className="cx-q">2 · เร่งด่วนแค่ไหน</h4>
        <div role="radiogroup" aria-label="ความเร่งด่วน" className="cx-choices">
          {SEVERITY.map((s) => (
            <Choice key={s.v} on={severity === s.v} onClick={() => setSeverity(s.v)}
              icon={s.v === 3 ? 'flag' : s.v === 2 ? 'heart' : 'chat'} title={s.t} sub={s.sub} />
          ))}
        </div>

        <h4 className="cx-q">3 · ที่ไหน / เมื่อไร <small>(ไม่บังคับ)</small></h4>
        <div className="cx-chips" role="group" aria-label="สถานที่">
          {PLACES.map((p) => (
            <button type="button" key={p} className={`cx-chip ${place === p ? 'on' : ''}`}
              onClick={() => setPlace(place === p ? '' : p)}>{p}</button>
          ))}
        </div>
        <input className="sf-input" type="date" value={when} max={today()} onChange={(e) => setWhen(e.target.value)}
          aria-label="วันที่เกิดเหตุ" />

        <h4 className="cx-q">4 · ใครเกี่ยวข้อง <small>(ไม่บังคับ)</small></h4>
        <input className="sf-input" maxLength={300} value={involved} onChange={(e) => setInvolved(e.target.value)}
          placeholder="ชื่อหรือลักษณะ เช่น เพื่อนห้องข้างๆ รุ่นพี่ (ไม่ต้องใส่ก็ได้)" />

        <h4 className="cx-q">5 · เล่าเหตุการณ์</h4>
        <textarea className="cx-first" required maxLength={3000} value={desc} placeholder="เกิดอะไรขึ้น เล่าเท่าที่สบายใจ…"
          onChange={(e) => setDesc(e.target.value)} />
        <div className="cx-count">{desc.length}/3000</div>

        <h4 className="cx-q">6 · ให้เขารู้ชื่อเราไหม</h4>
        <div role="radiogroup" aria-label="ระบุตัวตน" className="cx-choices">
          <Choice on={!anon} onClick={() => setAnon(false)} icon="user"
            title="ระบุตัวตน" sub="ช่วยเหลือและติดตามได้ตรงจุด" />
          <Choice on={anon} onClick={() => setAnon(true)} icon="lock"
            title="ไม่ระบุตัวตน" sub="ระบบไม่เก็บชื่อ ดูสถานะได้เฉพาะในเครื่องนี้" />
        </div>

        <h4 className="cx-q">7 · ส่งถึงใคร</h4>
        <div role="radiogroup" aria-label="ส่งถึงใคร" className="cx-choices">
          {canTeacher && (
            <Choice on={toTeacher} onClick={() => setToTeacher(true)} icon="cap"
              title="ครูประจำกลุ่ม + ผู้ดูแลส่วนกลาง" sub="ครูกลุ่มช่วยดูแลได้ใกล้ชิด" />
          )}
          <Choice on={!canTeacher || !toTeacher} onClick={() => setToTeacher(false)} icon="shield"
            title="ผู้ดูแลส่วนกลางเท่านั้น" sub="ครูกลุ่มจะไม่เห็น เหมาะกับเรื่องที่เกี่ยวกับครู หรือไม่สบายใจ" />
        </div>

        <button className="cx-cta" disabled={busy || !desc.trim() || !kind}>
          <Ico n="flag" size={18} /> {busy ? 'กำลังส่ง…' : 'ส่งรายงาน'}
        </button>
        {err && <p className="cx-err">{err}</p>}
      </form>
    </section>
  )
}

/* ---------- ส่งสำเร็จ ---------- */
export function ReportSent({ info, onMine, onHome, go }) {
  return (
    <section className="cx-empty sf-sent">
      <div className="sf-sent-ico"><Ico n="check" size={30} /></div>
      <h4>ส่งเรียบร้อยแล้ว</h4>
      <p>ขอบคุณที่กล้าบอก เราจะดูแลเรื่องนี้อย่างระมัดระวัง
        {info.anon ? ' เรื่องนี้ไม่ระบุตัวตน ดูสถานะได้เฉพาะในเครื่องนี้ (ถ้าล้างข้อมูลเบราว์เซอร์จะดูไม่ได้)' : ' คุณดูสถานะได้ที่ "เรื่องที่ฉันแจ้งไว้"'}</p>
      {info.severity === 3 && (
        <p className="sf-urgent">ถ้าตอนนี้ไม่ปลอดภัย ให้ไปอยู่ใกล้ครูหรือผู้ใหญ่ที่ไว้ใจทันที หรือโทร <a href="tel:191">191</a> / <a href="tel:1669">1669</a></p>
      )}
      <div className="sf-sent-btns">
        <button className="cx-cta small" onClick={onMine}>ดูสถานะ</button>
        <button className="cx-pill-btn" onClick={() => go('chat')}>คุยกับครูในแชต</button>
        <button className="cx-pill-btn" onClick={onHome}>กลับ</button>
      </div>
    </section>
  )
}

/* ---------- เรื่องที่ฉันแจ้งไว้ ---------- */
export function MyReports({ onBack }) {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    let alive = true
    supabase.rpc('incident_my', { p_tokens: readIncidentTokens() }).then(({ data, error }) => {
      if (!alive) return
      if (error) setErr('โหลดไม่สำเร็จ'); else setRows(data ?? [])
    })
    return () => { alive = false }
  }, [])

  return (
    <section className="cx-new">
      <Head title="เรื่องที่ฉันแจ้งไว้" sub="ดูความคืบหน้าและข้อความตอบกลับ" onBack={onBack} />
      {err && <p className="cx-err">{err}</p>}
      {!rows && !err && <div className="cx-skel list"><i /><i /></div>}
      {rows && rows.length === 0 && (
        <div className="cx-empty"><h4>ยังไม่มีเรื่องที่แจ้งไว้</h4><p>เรื่องที่แจ้งจะมาแสดงที่นี่</p></div>
      )}
      <div className="sf-list">
        {rows?.map((r) => (
          <article key={r.id} className="sf-row">
            <div className="sf-row-top">
              <b>{kindLabel(r.kind)}</b>
              <span className={`sf-st st-${r.status}`}>{statusLabel(r.status)}</span>
            </div>
            <small className="sf-meta">{fmtDate(r.created_at)}{r.is_anon ? ' · ไม่ระบุตัวตน' : ''}</small>
            {r.reply && <p className="sf-reply"><b>ข้อความจากผู้ดูแล:</b> {r.reply}</p>}
          </article>
        ))}
      </div>
    </section>
  )
}
