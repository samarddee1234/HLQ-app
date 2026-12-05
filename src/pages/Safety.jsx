import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import SafetyContent from './SafetyContent.jsx'
import SafetyInbox from './SafetyInbox.jsx'
import { MyReports, ReportForm, ReportSent } from './SafetyReport.jsx'
import { Head, Ico } from './safetyUi.jsx'

const HELP = [
  { n: '1323', t: 'สายด่วนสุขภาพจิต', s: 'ปรึกษาเมื่อเครียด เสียใจ หรือไม่ไหว', tel: '1323' },
  { n: '191', t: 'ตำรวจ', s: 'เมื่อมีอันตรายต่อชีวิตหรือร่างกาย', tel: '191' },
  { n: '1669', t: 'การแพทย์ฉุกเฉิน', s: 'เมื่อบาดเจ็บหรือเจ็บป่วยฉุกเฉิน', tel: '1669' },
  { n: '1300', t: 'ศูนย์ช่วยเหลือสังคม', s: 'เมื่อถูกทำร้าย ล่วงละเมิด หรือถูกกระทำรุนแรง', tel: '1300' },
]

function HelpNow({ onBack, go }) {
  return (
    <section className="cx-new">
      <Head title="ฉันต้องการความช่วยเหลือ" sub="ไม่ต้องรับมือคนเดียว" onBack={onBack} />
      <div className="sf-box">
        <h4>ตอนนี้ทำอะไรได้บ้าง</h4>
        <ol className="sf-steps">
          <li>ไปอยู่ในที่ปลอดภัย ใกล้ครูหรือคนที่ไว้ใจ</li>
          <li>บอกผู้ใหญ่ที่ไว้ใจ เช่น ครูประจำกลุ่มหรือผู้ปกครอง</li>
          <li>ไม่ต้องตอบโต้ด้วยความรุนแรง</li>
          <li>เก็บหลักฐาน เช่น แคปหน้าจอ จดวัน เวลา สถานที่</li>
        </ol>
      </div>
      <div className="sf-calls">
        {HELP.map((h) => (
          <a key={h.n} className="sf-call" href={`tel:${h.tel}`}>
            <span className="sf-call-n">{h.n}</span>
            <span className="sf-call-t"><b>{h.t}</b><small>{h.s}</small></span>
            <Ico n="phone" size={20} />
          </a>
        ))}
      </div>
      <button className="cx-cta" onClick={() => go('chat')}><Ico n="chat" size={18} /> คุยกับครูในแชต (ไม่ระบุตัวตนได้)</button>
      <p className="sf-hint">หมายเลขโทรฟรีได้ตามเงื่อนไขของผู้ให้บริการ กรุณาตรวจสอบหมายเลขกับโรงเรียนก่อนเผยแพร่</p>
    </section>
  )
}

function Card({ icon, title, sub, onClick, badge, tone }) {
  return (
    <button className={`sf-card ${tone ?? ''}`} onClick={onClick}>
      <span className="sf-card-ico"><Ico n={icon} size={24} /></span>
      <span className="sf-card-t"><b>{title}</b><small>{sub}</small></span>
      {badge > 0 && <span className="badge">{badge > 9 ? '9+' : badge}</span>}
    </button>
  )
}

export default function Safety({ profile, go }) {
  const staff = profile.role === 'murabbi' || profile.role === 'admin'
  const [view, setView] = useState('home')
  const [sent, setSent] = useState(null)
  const [newCount, setNewCount] = useState(0)

  useEffect(() => {
    if (!staff || view !== 'home') return
    supabase.rpc('incident_new_count').then(({ data }) => setNewCount(Number(data) || 0))
  }, [staff, view])

  const home = () => setView('home')

  if (view === 'help') return <HelpNow onBack={home} go={go} />
  if (view === 'report') return <ReportForm profile={profile} onBack={home} onSent={(i) => { setSent(i); setView('sent') }} />
  if (view === 'sent') return <ReportSent info={sent} onMine={() => setView('mine')} onHome={home} go={go} />
  if (view === 'mine') return <MyReports onBack={home} />
  if (view === 'content') return <SafetyContent profile={profile} onBack={home} />
  if (view === 'inbox') return <SafetyInbox profile={profile} onBack={home} />

  return (
    <div className="cx-wrap">
      <div className="cx-top">
        <div>
          <h3>รู้ทัน · ฟังเสียง · สร้างภูมิคุ้มกัน</h3>
          <p>พื้นที่ปลอดภัยของเรา ทุกเสียงมีความสำคัญ</p>
        </div>
      </div>
      <Card tone="alert" icon="phone" title="ฉันต้องการความช่วยเหลือ" sub="เบอร์ด่วนและสิ่งที่ทำได้ทันที" onClick={() => setView('help')} />
      <Card icon="flag" title="แจ้งเหตุ" sub="เล่าเหตุความรุนแรงหรือการรังแก ระบุตัวตนหรือไม่ก็ได้" onClick={() => setView('report')} />
      <Card icon="inbox" title="เรื่องที่ฉันแจ้งไว้" sub="ดูความคืบหน้าและข้อความตอบกลับ" onClick={() => setView('mine')} />
      <Card icon="book" title="รู้ทัน: ความรู้และข้อคิด" sub="เรื่องความรุนแรง จิตใจ อัลกุรอาน/ฮะดีษ" onClick={() => setView('content')} />
      {staff && (
        <Card icon="shield" title="เรื่องที่ได้รับ" badge={newCount} onClick={() => setView('inbox')}
          sub={profile.role === 'admin' ? 'รายงานเหตุทั้งหมด' : 'รายงานที่ส่งถึงครูกลุ่มของคุณ'} />
      )}
    </div>
  )
}
