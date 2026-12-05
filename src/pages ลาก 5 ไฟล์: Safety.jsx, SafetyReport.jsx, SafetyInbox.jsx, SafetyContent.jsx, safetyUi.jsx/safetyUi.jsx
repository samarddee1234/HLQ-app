// ส่วนประกอบร่วมของหน้า "รู้ทัน/แจ้งเหตุ" (ใช้สไตล์ cx- จากหน้าแชต)
const P = {
  back: 'M15 18l-6-6 6-6',
  plus: 'M12 5v14M5 12h14',
  user: 'M20 21a8 8 0 0 0-16 0M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  cap: 'M22 10L12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  check: 'M5 12l5 5L20 7',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  inbox: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5',
  chat: 'M4 5h16v11H9l-5 4z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
}
export function Ico({ n, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
  )
}

export function Choice({ on, onClick, icon, title, sub }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={`cx-choice ${on ? 'on' : ''}`} onClick={onClick}>
      <span className="cx-choice-ico"><Ico n={icon} size={22} /></span>
      <span className="cx-choice-t"><b>{title}</b>{sub && <small>{sub}</small>}</span>
      <span className="cx-tick"><Ico n="check" size={14} /></span>
    </button>
  )
}

export function Head({ title, sub, onBack }) {
  return (
    <header className="cx-thead">
      {onBack && <button className="cx-icon-btn" onClick={onBack} aria-label="กลับ"><Ico n="back" /></button>}
      <div className="cx-thead-t"><b>{title}</b>{sub && <span>{sub}</span>}</div>
    </header>
  )
}

export const KINDS = [
  { k: 'bullying', t: 'ถูกรังแก/ล้อเลียนซ้ำๆ' },
  { k: 'physical', t: 'ทำร้ายร่างกาย' },
  { k: 'verbal', t: 'ด่าทอ/ข่มขู่ด้วยคำพูด' },
  { k: 'online', t: 'รังแกทางออนไลน์' },
  { k: 'threat', t: 'ถูกบังคับ/คุกคาม' },
  { k: 'other', t: 'อื่น ๆ' },
]
export const kindLabel = (k) => KINDS.find((x) => x.k === k)?.t ?? k

export const SEVERITY = [
  { v: 1, t: 'เล่าให้ทราบไว้', sub: 'ยังไม่เร่งด่วน' },
  { v: 2, t: 'อยากให้ช่วยเร็วๆ', sub: 'กระทบความรู้สึกหรือการเรียน' },
  { v: 3, t: 'เร่งด่วน', sub: 'มีความเสี่ยงต่อความปลอดภัย' },
]
export const sevLabel = (v) => SEVERITY.find((x) => x.v === Number(v))?.t ?? ''

export const STATUS = [
  { k: 'new', t: 'รอรับเรื่อง' },
  { k: 'working', t: 'กำลังดำเนินการ' },
  { k: 'closed', t: 'ปิดเรื่องแล้ว' },
]
export const statusLabel = (k) => STATUS.find((x) => x.k === k)?.t ?? k

export const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) +
  ' ' + new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
