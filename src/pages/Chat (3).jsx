import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase.js'
import { addChatToken, newChatToken, readChatTokens } from '../chatTokens.js'
import PushCard from '../PushCard.jsx'

const TOPICS = ['เรื่องเรียน', 'ครอบครัว', 'เพื่อน', 'ถูกรังแก/ล้อเลียน', 'ความรู้สึก/จิตใจ', 'อื่น ๆ']

/* ---------- ไอคอนเล็ก ๆ ---------- */
const P = {
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  back: 'M15 18l-6-6 6-6',
  plus: 'M12 5v14M5 12h14',
  user: 'M20 21a8 8 0 0 0-16 0M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  cap: 'M22 10L12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  mask: 'M4 8c4-2 12-2 16 0v4c0 4-3 7-8 7s-8-3-8-7zM8.5 12h.01M15.5 12h.01',
  check: 'M5 12l5 5L20 7',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
}
function Ico({ n, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
  )
}

/* ---------- เวลา/วันที่ ---------- */
const hhmm = (iso) => new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
const dayKey = (iso) => new Date(iso).toDateString()
function dayLabel(iso) {
  const d = new Date(iso), now = new Date()
  const diff = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 86400000)
  if (diff === 0) return 'วันนี้'
  if (diff === 1) return 'เมื่อวาน'
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'long' })
}
function shortTime(iso) {
  const d = new Date(iso), now = new Date()
  const diff = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 86400000)
  if (diff === 0) return hhmm(iso)
  if (diff === 1) return 'เมื่อวาน'
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
}
const tellRead = () => window.dispatchEvent(new Event('chat-read'))

/* ---------- ภาพแทนตัวตน (avatar) ---------- */
function Avatar({ kind, seed = 0, size = 44 }) {
  const hue = (Number(seed) * 47) % 360
  const icon = kind === 'anon' ? 'mask' : kind === 'admin' ? 'shield' : kind === 'student' ? 'user' : 'cap'
  return (
    <span className="cx-avatar" style={{ width: size, height: size, '--h': hue }}>
      <Ico n={icon} size={Math.round(size * 0.5)} />
    </span>
  )
}

/* ---------- หน้าต่างสนทนา ---------- */
function ThreadView({ thread, staff, onBack, onChanged }) {
  const [msgs, setMsgs] = useState(null)
  const [pending, setPending] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const endRef = useRef(null)
  const taRef = useRef(null)
  const token = thread.anon && !staff ? thread.token : null

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('chat_thread_messages', { p_thread: thread.id, p_token: token })
    if (error) { setErr('เปิดแชตนี้ไม่ได้'); return }
    setMsgs(data ?? [])
    tellRead()
  }, [thread.id, token])

  useEffect(() => {
    load()
    // แชตที่ผูกบัญชี และฝั่งครู: ข้อความเข้าทันทีด้วย Realtime / แชตนิรนามฝั่งนักเรียน: เช็กซ้ำทุก 5 วินาที
    const ch = supabase
      .channel('chat-thread-' + thread.id)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `thread_id=eq.${thread.id}` }, load)
      .subscribe()
    const timer = setInterval(() => { if (!document.hidden && token) load() }, 5000)
    return () => { clearInterval(timer); supabase.removeChannel(ch) }
  }, [thread.id, token, load])

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [msgs?.length, pending.length])

  function grow() {
    const el = taRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 140) + 'px'
  }

  async function send(e) {
    e?.preventDefault()
    const body = text.trim()
    if (!body || busy) return
    const tmp = { id: 'tmp-' + Date.now(), body, created_at: new Date().toISOString(), pending: true }
    setPending((p) => [...p, tmp])
    setText(''); setBusy(true); setErr('')
    requestAnimationFrame(grow)
    const { error } = await supabase.rpc('chat_send', { p_thread: thread.id, p_body: body, p_token: token })
    setBusy(false)
    if (error) {
      setPending((p) => p.filter((x) => x.id !== tmp.id))
      setText(body)
      setErr('ส่งไม่สำเร็จ ลองใหม่อีกครั้งนะ')
      return
    }
    await load()
    setPending((p) => p.filter((x) => x.id !== tmp.id))
    onChanged?.()
  }

  function onKey(e) {
    // คอมพิวเตอร์: Enter ส่ง, Shift+Enter ขึ้นบรรทัดใหม่ / มือถือ: Enter ขึ้นบรรทัดใหม่
    if (e.key === 'Enter' && !e.shiftKey && window.matchMedia?.('(pointer: fine)').matches) send(e)
  }

  async function setStatus(status) {
    const { error } = await supabase.rpc('chat_set_status', { p_thread: thread.id, p_status: status })
    if (error) return setErr('ทำรายการไม่ได้')
    onChanged?.(status)
  }

  const who = staff
    ? (thread.student_name ?? `นิรนาม${thread.group_name ? ` · กลุ่ม ${thread.group_name}` : ''}`)
    : (thread.to_admin ? 'ผู้ดูแลส่วนกลาง' : 'ครูประจำกลุ่ม')
  const avatarKind = staff ? (thread.anon ? 'anon' : 'student') : (thread.to_admin ? 'admin' : 'teacher')

  const all = [...(msgs ?? []), ...pending.map((p) => ({ ...p, from_staff: staff }))]
  const rows = []
  let lastDay = '', lastWho = null
  for (const m of all) {
    const k = dayKey(m.created_at)
    if (k !== lastDay) { rows.push({ sep: dayLabel(m.created_at), key: 'd' + k }); lastDay = k; lastWho = null }
    const mine = staff ? m.from_staff : !m.from_staff
    rows.push({ m, mine, first: lastWho !== mine, key: m.id })
    lastWho = mine
  }

  return (
    <section className="cx-thread">
      <header className="cx-thead">
        <button className="cx-icon-btn" onClick={onBack} aria-label="กลับ"><Ico n="back" /></button>
        <Avatar kind={avatarKind} seed={thread.id} size={40} />
        <div className="cx-thead-t">
          <b>{who}</b>
          <span>
            {thread.anon && <><Ico n="lock" size={12} /> นิรนาม · </>}
            {thread.subject || (staff ? 'แชตกับนักเรียน' : 'แชตของฉัน')}
          </span>
        </div>
        {staff && (
          <button className="cx-pill-btn" onClick={() => setStatus(thread.status === 'closed' ? 'open' : 'closed')}>
            {thread.status === 'closed' ? 'เปิดเรื่องอีกครั้ง' : 'ปิดเรื่อง'}
          </button>
        )}
      </header>

      {thread.anon && (
        <p className="cx-note">
          {staff
            ? 'แชตนิรนาม: ระบบไม่เก็บว่าใครเป็นผู้ส่ง โปรดอย่าพยายามเดาตัวผู้ส่ง ตอบด้วยความอ่อนโยน และถ้าข้อความสื่อถึงอันตราย ให้ปรึกษาแอดมินหรือครูแนะแนวทันที'
            : 'ครูไม่เห็นชื่อของคุณ ดูแชตนี้ได้เฉพาะในเครื่องและเบราว์เซอร์นี้'}
        </p>
      )}

      <div className="cx-log" aria-live="polite">
        {!msgs && <div className="cx-skel"><i /><i /><i /></div>}
        {rows.map((r) => r.sep ? (
          <div key={r.key} className="cx-day"><span>{r.sep}</span></div>
        ) : (
          <div key={r.key} className={`cx-row ${r.mine ? 'mine' : 'theirs'} ${r.first ? 'first' : ''}`}>
            {!r.mine && r.first && <Avatar kind={avatarKind} seed={thread.id} size={28} />}
            {!r.mine && !r.first && <span className="cx-gap" />}
            <div className={`cx-bubble ${r.m.pending ? 'pending' : ''}`}>
              {!r.mine && r.first && r.m.from_staff && r.m.sender_label && <b className="cx-who">{r.m.sender_label}</b>}
              <div className="pre">{r.m.body}</div>
              <span className="cx-time">{r.m.pending ? 'กำลังส่ง…' : hhmm(r.m.created_at)}</span>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {err && <p className="cx-err">{err}</p>}
      <form onSubmit={send} className="cx-composer">
        <textarea
          ref={taRef} rows={1} aria-label="พิมพ์ข้อความ" placeholder="พิมพ์ข้อความ…" maxLength={2000}
          value={text} onChange={(e) => { setText(e.target.value); grow() }} onKeyDown={onKey}
        />
        <button className="cx-send" disabled={!text.trim() || busy} aria-label="ส่ง"><Ico n="send" size={20} /></button>
      </form>
    </section>
  )
}

/* ---------- ตัวเลือกแบบการ์ด (แทนปุ่มวงกลม) ---------- */
function Choice({ on, onClick, icon, title, sub }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={`cx-choice ${on ? 'on' : ''}`} onClick={onClick}>
      <span className="cx-choice-ico"><Ico n={icon} size={22} /></span>
      <span className="cx-choice-t"><b>{title}</b><small>{sub}</small></span>
      <span className="cx-tick"><Ico n="check" size={14} /></span>
    </button>
  )
}

/* ---------- เริ่มแชตใหม่ ---------- */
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
    if (error) return setErr('ส่งไม่สำเร็จ ลองใหม่อีกครั้งนะ')
    onCreated(data)
  }

  return (
    <section className="cx-new">
      <header className="cx-thead">
        <button className="cx-icon-btn" onClick={onCancel} aria-label="กลับ"><Ico n="back" /></button>
        <div className="cx-thead-t"><b>เริ่มแชตใหม่</b><span>เล่าให้ครูฟังได้เลย เราจะค่อยๆ ฟัง</span></div>
      </header>

      <form onSubmit={submit}>
        <h4 className="cx-q">1 · อยากคุยกับใคร</h4>
        <div role="radiogroup" aria-label="คุยกับใคร" className="cx-choices">
          {profile?.group_id && (
            <Choice on={!toAdmin} onClick={() => setToAdmin(false)} icon="cap"
              title="ครูประจำกลุ่มของฉัน" sub="คุยกับครูที่ดูแลกลุ่มของเรา" />
          )}
          <Choice on={toAdmin} onClick={() => setToAdmin(true)} icon="shield"
            title="ผู้ดูแลส่วนกลาง" sub="ครูกลุ่มไม่เห็น เหมาะกับเรื่องที่เกี่ยวกับครู" />
        </div>

        <h4 className="cx-q">2 · ให้เขารู้ชื่อเราไหม</h4>
        <div role="radiogroup" aria-label="ให้เขารู้ชื่อไหม" className="cx-choices">
          <Choice on={!anon} onClick={() => setAnon(false)} icon="user"
            title="ระบุตัวตน" sub="เขารู้ว่าเป็นเรา ช่วยเหลือได้ตรงจุด" />
          <Choice on={anon} onClick={() => setAnon(true)} icon="lock"
            title="ไม่ระบุตัวตน" sub="ระบบไม่เก็บชื่อ ดูแชตได้เฉพาะในเครื่องนี้" />
        </div>

        <h4 className="cx-q">3 · เรื่องอะไร <small>(ไม่บังคับ)</small></h4>
        <div className="cx-chips" role="group" aria-label="หัวข้อ">
          {TOPICS.map((t) => (
            <button type="button" key={t} className={`cx-chip ${subject === t ? 'on' : ''}`}
              onClick={() => setSubject(subject === t ? '' : t)}>{t}</button>
          ))}
        </div>

        <h4 className="cx-q">4 · อยากบอกอะไร</h4>
        <textarea className="cx-first" required maxLength={2000} value={body} placeholder="พิมพ์ได้เลย…"
          onChange={(e) => setBody(e.target.value)} />
        <div className="cx-count">{body.length}/2000</div>

        <button className="cx-cta" disabled={busy || !body.trim()}>
          <Ico n="send" size={18} /> {busy ? 'กำลังส่ง…' : 'ส่งข้อความ'}
        </button>
        {err && <p className="cx-err">{err}</p>}
      </form>
    </section>
  )
}

/* ---------- หน้าหลักของแท็บแชต ---------- */
export default function Chat({ profile }) {
  const staff = profile.role === 'murabbi' || profile.role === 'admin'
  const [list, setList] = useState(null)
  const [open, setOpen] = useState(null)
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

  // นักเรียน: หารหัสลับที่ตรงกับกระทู้นิรนามโดยลองทีละรหัส (ฐานข้อมูลไม่ส่งรหัสกลับมา)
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
          const { data } = await supabase.rpc('chat_my_threads', { p_tokens: readChatTokens() })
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

  const nameOf = (t) => staff
    ? (t.student_name ?? `นิรนาม${t.group_name ? ` · กลุ่ม ${t.group_name}` : ''}`)
    : (t.to_admin ? 'ผู้ดูแลส่วนกลาง' : 'ครูประจำกลุ่ม')
  const kindOf = (t) => staff ? (t.anon ? 'anon' : 'student') : (t.to_admin ? 'admin' : 'teacher')

  return (
    <div className="cx-wrap">
      <section className="cx-top">
        <div>
          <h3>แชต</h3>
          <p>{staff
            ? 'ข้อความจากนักเรียนที่เลือกคุยกับครูหรือผู้ดูแล ข้อความใหม่จะขึ้นทันทีเมื่อเปิดแอปอยู่'
            : 'คุยกับครูตัวต่อตัว เลือกได้ว่าจะให้เขารู้ชื่อหรือไม่'}</p>
        </div>
        {!staff && list && list.length > 0 && (
          <button className="cx-fab" onClick={() => setCreating(true)}><Ico n="plus" size={18} /> แชตใหม่</button>
        )}
      </section>

      <PushCard staff={staff} />

      {loadErr && <p className="cx-err">{loadErr}</p>}
      {!list && <div className="cx-skel list"><i /><i /><i /></div>}

      {list && list.length === 0 && !loadErr && (
        <section className="cx-empty">
          <svg viewBox="0 0 120 90" width="150" aria-hidden="true">
            <rect x="8" y="14" width="68" height="40" rx="16" fill="var(--sky-2)" />
            <path d="M24 54l-4 14 18-14z" fill="var(--sky-2)" />
            <rect x="44" y="40" width="68" height="36" rx="16" fill="var(--navy-2)" opacity=".9" />
            <path d="M96 76l6 10-20-10z" fill="var(--navy-2)" opacity=".9" />
            <circle cx="30" cy="34" r="3.5" fill="#fff" /><circle cx="42" cy="34" r="3.5" fill="#fff" /><circle cx="54" cy="34" r="3.5" fill="#fff" />
          </svg>
          <h4>ยังไม่มีแชต</h4>
          <p>{staff ? 'เมื่อมีนักเรียนส่งข้อความ จะขึ้นที่นี่' : 'มีเรื่องอยากเล่า หรืออยากปรึกษาครู เริ่มได้เลย ไม่ต้องกังวล'}</p>
          {!staff && <button className="cx-cta small" onClick={() => setCreating(true)}><Ico n="plus" size={18} /> เริ่มแชตใหม่</button>}
        </section>
      )}

      <div className="cx-list">
        {list?.map((t) => (
          <button key={t.id} className={`cx-item ${t.unread > 0 ? 'unread' : ''}`} onClick={() => openThread(t)}>
            <Avatar kind={kindOf(t)} seed={t.id} />
            <span className="cx-item-main">
              <span className="cx-item-top">
                <b>{nameOf(t)}</b>
                {t.anon && <span className="cx-tag"><Ico n="lock" size={11} /> นิรนาม</span>}
                {t.status === 'closed' && <span className="cx-tag soft">ปิดเรื่องแล้ว</span>}
              </span>
              <span className="cx-item-body">
                {t.subject ? `${t.subject} · ` : ''}{t.last_body}
              </span>
            </span>
            <span className="cx-item-side">
              <span className="cx-item-time">{shortTime(t.last_message_at)}</span>
              {t.unread > 0 && <span className="badge">{t.unread}</span>}
            </span>
          </button>
        ))}
      </div>

      {!staff && (
        <section className="cx-help">
          <span className="cx-help-ico"><Ico n="phone" size={20} /></span>
          <div>
            <b>ถ้ารู้สึกไม่ปลอดภัย</b>
            <p>ข้อความในแชตอาจไม่ถูกอ่านทันที ถ้าคุณคิดทำร้ายตัวเอง หรือมีใครทำให้ไม่ปลอดภัย บอกครูหรือผู้ใหญ่ที่ไว้ใจเดี๋ยวนี้ หรือโทรสายด่วนสุขภาพจิต <b>1323</b> (ฟรี 24 ชั่วโมง)</p>
            <a className="cx-pill-btn" href="tel:1323">โทร 1323</a>
          </div>
        </section>
      )}
    </div>
  )
}
