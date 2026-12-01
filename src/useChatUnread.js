import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { readChatTokens } from './chatTokens.js'

// จำนวนข้อความแชตที่ยังไม่อ่าน (ใช้แสดงตัวเลขบนแท็บ)
// ข้อความของแชตระบุตัวตน/ฝั่งครูเด้งทันทีด้วย Realtime ส่วนแชตนิรนามฝั่งนักเรียนเช็กซ้ำทุก 20 วินาที
export default function useChatUnread(profile) {
  const [n, setN] = useState(0)
  const uid = profile?.id
  const enabled = Boolean(uid) && ['student', 'murabbi', 'admin'].includes(profile?.role)

  const refresh = useCallback(async () => {
    if (!enabled) return
    const { data, error } = await supabase.rpc('chat_unread_total', { p_tokens: readChatTokens() })
    if (!error && typeof data === 'number') setN(data)
  }, [enabled])

  useEffect(() => {
    if (!enabled) { setN(0); return undefined }
    refresh()
    const ch = supabase
      .channel('chat-unread-' + uid)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, refresh)
      .subscribe()
    const timer = setInterval(() => { if (!document.hidden) refresh() }, 20000)
    const onVis = () => { if (!document.hidden) refresh() }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('chat-read', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('chat-read', refresh)
      supabase.removeChannel(ch)
    }
  }, [enabled, uid, refresh])

  return n
}
