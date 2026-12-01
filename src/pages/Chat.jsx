import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase.js'
import { addChatToken, newChatToken, readChatTokens } from '../chatTokens.js'

const TOPICS = ['เรื่องเรียน', 'ครอบครัว', 'เพื่อน', 'ถูกรังแก/ล้อเลียน', 'ความรู้สึก/จิตใจ', 'อื่น ๆ']

const fmt = (iso) =>
  new Date(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const tellRead = () => window.dispatchEvent(new Event('chat-read'))

/* ---------- หน้าต่างสนทนา (ใช้ทั้งนักเรียนและครู) ---------- */
function ThreadView({ thread, staff, onBack, onChanged }) {
  const [msgs, setMsgs] = useState(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const endRef = useRef(null)
  // นักเรียนส่งรหัสลับของแชตนิรนามที่ตรงกับกระทู้นี้ (ถ้ามี) ฝั่งครูไม่ต้องใช้
  const token = thread.anon && !staff ? thread.token : null

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('chat_thread_messages', { p_thread: thread.id, p_token: token })
    if (error) { setErr('เปิดแชตนี้ไม่ได้'); return }
    setMsgs(data ?? [])
    tellRead()
  }, [thread.id, token])

  useEffect(() => {
    load()
    // Realtime ใช้ได้กับแชตที่ผูกบัญชี (และฝั่งครูเสมอ) ส่วนแชตนิรนามฝั่งนักเรียนใช้การเช็กซ้ำทุก 5 วินาที
    const ch = supabase
      .channel('chat-thread-' + thread.id)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `thread_id=eq.${thread.id}` }, load)
      .subscribe()
    const timer = setInterval(() => { if (!document.hidden && token) load() }, 5000)
    return () => { clearInterval(timer); supabase.removeChannel(ch) }
  }, [thread.id, token, load])

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }) }, [msgs?.length])

  async function send(e) {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('chat_send', { p_thread: thread.id, p_body: body, p_token: token })
    setBusy(false)
    if (error) return setErr('ส่งไม่สำเร็จ ลองใหม่อีกครั้ง')
    setText('')
    await load()
    onChanged?.()
  }

  async function setStatus(status) {
    const { error } = await supabase.rpc('chat_set_status', { p_thread: thread.id, p_status: status })
    if (error) return setErr('ทำรายการไม่ได้')
    onChanged?.(status)
  }

  const who = staff
    ? (thread.student_name ?? `นิรนาม${thread.group_name ? ` (กลุ่ม ${thread.group_name})` : ''}`)
    : (thread.to_admin ? 'ผู้ดูแลส่วนกลาง' : 'ครูประจำกลุ่ม')

  return (
    <section className="card">
      <div className="row between">
        <button className="btn ghost small" onClick={onBack}>← กลับ</button>
        {staff && (
          <button className="btn ghost small" onClick={() => setStatus(thread.status === 'closed' ? 'open' : 'closed')}>
            {thread.status === 'closed' ? 'เปิดเรื่องอีกครั้ง' : 'ปิดเรื่อง'}
          </button>
        )}
      </div>
      <h3>{who}{thread.subject ? ` · ${thread.subject}` : ''}</h3>
      {staff && thread.anon && (
        <p className="muted">แชตนิรนาม: ระบบไม่เก็บว่าใครเป็นผู้ส่ง โปรดอย่าพยายามเดาตัวผู้ส่ง ตอบด้วยความอ่อนโยน
          และถ้าข้อความสื่อถึงอันตราย ให้ปรึกษาแอดมินหรือครูแนะแนวทันที</p>
      )}
      {!staff && thread.anon && (
        <p className="muted">แชตนิรนาม: ครูไม่เห็นชื่อของคุณ ดูแชตนี้ได้เฉพาะในเครื่องและเบราว์เซอร์นี้</p>
      )}
      <div className="chat-log" aria-live="polite">
        {!msgs && <p className="muted">กำลังโหลด…</p>}
        {msgs?.map((m) => {
          const mine = staff ? m.from_staff : !m.from_staff
          return (
            <div key={m.id} className={`bubble ${mine ? 'mine' : 'theirs'}`}>
              {!mine && <b className="bubble-who">{m.from_staff ? (m.sender_label || 'ครู') : who}</b>}
              <div className="pre">{m.body}</div>
              <span className="bubble-time">{fmt(m.created_at)}</span>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="composer">
        <textarea
          aria-label="พิมพ์ข้อความ" placeholder="พิมพ์ข้อความ…" maxLength={2000}
          value={text} onChange={(e) => setText(e.target.value)}
        />
        <button className="btn" disabled={busy || !text.trim()}>ส่ง</button>
      </form>
      {err && <p className="msg err">{err}</p>}
    </section>
  )
}

/* ---------- เริ่มแชตใหม่ (นักเรียน) ---------- */
function NewChat({ profile, onCreated, onCancel }) {
  const [toAdmin, setToAdmin] = useState(!profile?.group_id)
  const [anon, setAnon] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    const token = anon ? newChatToken() : null
    if (token) addChatToken(token)
    const { data, error } = await supabase.rpc('chat_start', {
      p_to_admin: toAdmin, p_anon: anon, p_token: token, p_subject: subject, p_body: body.trim(),
    })
    setBusy(false)
    if (error) return setErr('ส่งไม่สำเร็จ ลองใหม่อีกครั้ง')
    onCreated(data)
  }

  return (
    <section className="card">
      <div className="row between">
        <h3>เริ่มแชตใหม่</h3>
        <button className="btn ghost small" onClick={onCancel}>ยกเลิก</button>
      </div>
      <form onSubmit={submit}>
        <fieldset className="field" style={{ border: 0, padding: 0, margin: '10px 0' }}>
          <legend className="muted">คุยกับใคร</legend>
          {profile?.group_id && (
            <label className="check-row" style={{ padding: '6px 0' }}>
              <input type="radio" name="to" checked={!toAdmin} onChange={() => setToAdmin(false)} />
              <span>ครูประจำกลุ่มของฉัน</span>
            </label>
          )}
          <label className="check-row" style={{ padding: '6px 0' }}>
            <input type="radio" name="to" checked={toAdmin} onChange={() => setToAdmin(true)} />
            <span>ผู้ดูแลส่วนกลางของโรงเรียน <span className="muted">(ครูกลุ่มไม่เห็น เหมาะกับเรื่องที่เกี่ยวกับครู)</span></span>
          </label>
        </fieldset>
        <fieldset className="field" style={{ border: 0, padding: 0, margin: '10px 0' }}>
          <legend className="muted">ให้เขารู้ชื่อฉันไหม</legend>
          <label className="check-row" style={{ padding: '6px 0' }}>
            <input type="radio" name="anon" checked={!anon} onChange={() => setAnon(false)} />
            <span>ระบุตัวตน <span className="muted">(เขารู้ว่าเป็นฉัน ช่วยเหลือได้ตรงจุด)</span></span>
          </label>
          <label className="check-row" style={{ padding: '6px 0' }}>
            <input type="radio" name="anon" checked={anon} onChange={() => setAnon(true)} />
            <span>ไม่ระบุตัวตน <span className="muted">(ระบบไม่เก็บชื่อ ดูแชตได้เฉพาะในเครื่องนี้)</span></span>
          </label>
        </fieldset>
        <div className="chips" role="group" aria-label="หัวข้อ (ไม่บังคับ)">
          {TOPICS.map((t) => (
            <button type="button" key={t} className={`chip ${subject === t ? 'on' : ''}`}
              onClick={() => setSubject(subject === t ? '' : t)}>{t}</button>
          ))}
        </div>
        <label className="field">ข้อความแรก (ไม่เกิน 2,000 ตัวอักษร)
          <textarea required maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <button className="btn" disabled={busy || !body.trim()}>ส่ง</button>
        {err && <p className="msg err">{err}</p>}
      </form>
    </section>
  )
}

/* ---------- หน้าหลักของแท็บแชต ---------- */
export default function Chat({ profile }) {
  const staff = profile.role === 'murabbi' || profile.role === 'admin'
  const [list, setList] = useState(null)
  const [open, setOpen] = useState(null) // กระทู้ที่เปิดอยู่
  const [creating, setCreating] = useState(false)
  const [loadErr, setLoadErr] = useState('')

  const load = useCallback(async () => {
    const tokens = readChatTokens()
    const { data, error } = staff
      ? await supabase.rpc('chat_staff_threads')
      : await supabase.rpc('chat_my_threads', { p_tokens: tokens })
    if (error) { setLoadErr('โหลดรายการแชตไม่ได้ (ถ้าเพิ่งอัปเดต ตรวจสอบว่ารัน migration_09 แล้ว)'); setList([]); return }
    setLoadErr('')
    setList(data ?? [])
  }, [staff])

  useEffect(() => {
    load()
    const ch = supabase
      .channel('chat-list-' + profile.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, load)
      .subscribe()
    const timer = setInterval(() => { if (!document.hidden && !staff) load() }, 15000)
    return () => { clearInterval(timer); supabase.removeChannel(ch) }
  }, [load, profile.id, staff])

  // นักเรียน: หารหัสลับที่ตรงกับกระทู้นิรนามโดยลองเปิดทีละรหัส (ฐานข้อมูลไม่ได้ส่งรหัสกลับมา)
  async function openThread(t) {
    if (!staff && t.anon) {
      for (const tk of readChatTokens()) {
        const { error } = await supabase.rpc('chat_thread_messages', { p_thread: t.id, p_token: tk })
        if (!error) { setOpen({ ...t, token: tk }); return }
      }
      return
    }
    setOpen(t)
  }

  if (creating) {
    return (
      <NewChat
        profile={profile}
        onCancel={() => setCreating(false)}
        onCreated={async (id) => {
          setCreating(false)
          const tokens = readChatTokens()
          const { data } = await supabase.rpc('chat_my_threads', { p_tokens: tokens })
          setList(data ?? [])
          const t = (data ?? []).find((x) => x.id === id)
          if (t) openThread(t)
        }}
      />
    )
  }

  if (open) {
    return (
      <ThreadView
        thread={open} staff={staff}
        onBack={() => { setOpen(null); load() }}
        onChanged={(status) => { if (status) setOpen({ ...open, status }); load() }}
      />
    )
  }

  return (
    <>
      <section className="card">
        <div className="row between">
          <h3>แชต</h3>
          {!staff && <button className="btn" onClick={() => setCreating(true)}>+ เริ่มแชตใหม่</button>}
        </div>
        <p className="muted">
          {staff
            ? 'ข้อความจากนักเรียนที่เลือกคุยกับครูหรือผู้ดูแล ตอบได้ที่นี่ ข้อความใหม่จะขึ้นทันทีเมื่อเปิดแอปอยู่'
            : 'คุยกับครูหรือผู้ดูแลแบบตัวต่อตัว เลือกได้ว่าจะให้เขารู้ชื่อหรือไม่ และเลือกได้ว่าจะคุยกับครูกลุ่มหรือผู้ดูแลส่วนกลาง'}
        </p>
        {loadErr && <p className="msg err">{loadErr}</p>}
        {!list && <p className="muted">กำลังโหลด…</p>}
        {list && list.length === 0 && !loadErr && <p className="muted">ยังไม่มีแชต</p>}
        <div className="chat-list">
          {list?.map((t) => (
            <button key={t.id} className={`chat-item ${t.unread > 0 ? 'unread' : ''}`} onClick={() => openThread(t)}>
              <span className="chat-item-top">
                <b>
                  {staff
                    ? (t.student_name ?? `นิรนาม${t.group_name ? ` (กลุ่ม ${t.group_name})` : ''}`)
                    : (t.to_admin ? 'ผู้ดูแลส่วนกลาง' : 'ครูประจำกลุ่ม')}
                </b>
                {t.anon && <span className="tag">นิรนาม</span>}
                {t.status === 'closed' && <span className="tag">ปิดเรื่อง</span>}
                {t.unread > 0 && <span className="badge">{t.unread}</span>}
              </span>
              <span className="chat-item-body">{t.subject ? `${t.subject} · ` : ''}{t.last_body}</span>
              <span className="muted">{fmt(t.last_message_at)}</span>
            </button>
          ))}
        </div>
      </section>

      {!staff && (
        <section className="card">
          <h3>ถ้ารู้สึกไม่ปลอดภัย</h3>
          <p>หากคุณกำลังคิดทำร้ายตัวเอง หรือมีใครทำให้คุณไม่ปลอดภัย กรุณาบอกครูหรือผู้ใหญ่ที่ไว้ใจทันที ข้อความในแชตอาจไม่ได้ถูกอ่านทันที</p>
          <p>สายด่วนสุขภาพจิต <b>1323</b> (กรมสุขภาพจิต) โทรฟรีตลอด 24 ชั่วโมง</p>
          <a className="btn ghost small" href="tel:1323" style={{ display: 'inline-block', textDecoration: 'none' }}>โทร 1323</a>
        </section>
      )}
    </>
  )
}
