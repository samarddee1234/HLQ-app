import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'

// จำนวนรายงานเหตุใหม่ที่ผู้ดูแล (ครู/แอดมิน) ยังไม่ได้รับเรื่อง ใช้แสดงจุดแดงที่เมนู
export default function useIncidentNew(profile) {
  const staff = profile?.role === 'murabbi' || profile?.role === 'admin'
  const [n, setN] = useState(0)

  useEffect(() => {
    if (!staff) { setN(0); return undefined }
    let alive = true
    const load = async () => {
      const { data, error } = await supabase.rpc('incident_new_count')
      if (alive && !error) setN(Number(data) || 0)
    }
    load()
    const t = setInterval(load, 45000)
    window.addEventListener('incident-changed', load)
    return () => { alive = false; clearInterval(t); window.removeEventListener('incident-changed', load) }
  }, [staff, profile?.id])

  return n
}
