import { useEffect, useState } from 'react'
import { disablePush, enablePush, pushState, pushSupport } from './push.js'

const Bell = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7zM10 20a2 2 0 0 0 4 0" />
  </svg>
)

// การ์ดเปิด/ปิดการแจ้งเตือนเด้งบนมือถือ แสดงในหน้าแชต
export default function PushCard({ staff }) {
  const support = pushSupport()
  const [state, setState] = useState(null) // 'on' | 'off' | 'denied'
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (support === 'ok') pushState().then(setState)
  }, [support])

  async function toggle(on) {
    setBusy(true); setErr('')
    try { setState(on ? await enablePush() : await disablePush()) }
    catch { setErr('ตั้งค่าการแจ้งเตือนไม่สำเร็จ ลองใหม่อีกครั้ง') }
    setBusy(false)
  }

  if (support === 'unsupported') return null

  if (support === 'ios-install') {
    return (
      <section className="cx-push">
        <span className="cx-push-ico"><Bell /></span>
        <div>
          <b>อยากให้แจ้งเตือนเด้งบน iPhone</b>
          <p>ต้องติดตั้งแอปลงหน้าจอก่อน: เปิดเว็บนี้ด้วย Safari กดปุ่มแชร์ (สี่เหลี่ยมมีลูกศรขึ้น) แล้วเลือก "เพิ่มลงในหน้าจอโฮม" จากนั้นเปิดแอปจากไอคอนบนหน้าจอ แล้วกลับมาที่หน้านี้</p>
        </div>
      </section>
    )
  }

  if (state === null) return null

  if (state === 'on') {
    return (
      <section className="cx-push on">
        <span className="cx-push-ico"><Bell /></span>
        <div className="cx-push-t"><b>การแจ้งเตือนเปิดอยู่</b>
          {!staff && <small>แชตแบบไม่ระบุตัวตนจะไม่เด้งแจ้งเตือน เพื่อให้ยังเป็นนิรนามจริง เปิดแอปเพื่อดูคำตอบ</small>}
        </div>
        <button className="cx-pill-btn" disabled={busy} onClick={() => toggle(false)}>ปิด</button>
      </section>
    )
  }

  if (state === 'denied') {
    return (
      <section className="cx-push">
        <span className="cx-push-ico"><Bell /></span>
        <div><b>การแจ้งเตือนถูกบล็อกไว้</b>
          <p>เปิดได้ที่การตั้งค่าของเบราว์เซอร์/แอป (ไอคอนแม่กุญแจข้างชื่อเว็บ → การแจ้งเตือน → อนุญาต) แล้วโหลดหน้านี้ใหม่</p></div>
      </section>
    )
  }

  return (
    <section className="cx-push">
      <span className="cx-push-ico"><Bell /></span>
      <div className="cx-push-t"><b>เปิดการแจ้งเตือน</b>
        <small>{staff ? 'ให้มีเสียงเด้งเมื่อนักเรียนส่งข้อความ แม้ไม่ได้เปิดแอป' : 'ให้เด้งเตือนเมื่อครูตอบแชตของคุณ (แชตแบบระบุตัวตน)'}</small></div>
      <button className="cx-pill-btn solid" disabled={busy} onClick={() => toggle(true)}>{busy ? '…' : 'เปิด'}</button>
      {err && <p className="cx-err" style={{ flexBasis: '100%' }}>{err}</p>}
    </section>
  )
}
