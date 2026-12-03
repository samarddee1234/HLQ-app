import { supabase } from './supabase.js'

// กุญแจสาธารณะ (ไม่เป็นความลับ ใส่ในโค้ดได้) คู่กับกุญแจลับที่ตั้งไว้ใน Supabase Secrets
export const VAPID_PUBLIC_KEY = 'BOhUujI76DfwmEcSjZN3UM9SSZiDHkfxpA0PyQx4okZAdQLRSm0sMsxQt4EoXiHyumdbxpVmWUzYC6Os-9vxS84'

function keyBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

// 'ok' = ใช้ได้ / 'ios-install' = iPhone ต้องติดตั้งแอปลงหน้าจอก่อน / 'unsupported' = เบราว์เซอร์นี้ไม่รองรับ
export function pushSupport() {
  const ua = navigator.userAgent || ''
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true
  if (ios && !standalone) return 'ios-install'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  return 'ok'
}

async function registration() {
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('no-sw')), 5000))
  return Promise.race([navigator.serviceWorker.ready, timeout])
}

async function saveToServer(sub) {
  const j = sub.toJSON()
  const { error } = await supabase.rpc('push_save', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth })
  if (error) throw error
}

// สถานะปัจจุบัน: 'on' | 'off' | 'denied'  (ถ้าเปิดอยู่ จะผูกเครื่องนี้กับบัญชีที่ล็อกอินอยู่ซ้ำอีกครั้ง กรณีใช้เครื่องร่วมกัน)
export async function pushState() {
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') return 'off'
  try {
    const sub = await (await registration()).pushManager.getSubscription()
    if (!sub) return 'off'
    await saveToServer(sub)
    return 'on'
  } catch {
    return 'off'
  }
}

export async function enablePush() {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return 'denied'
  const reg = await registration()
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) })
  await saveToServer(sub)
  return 'on'
}

export async function disablePush() {
  const sub = await (await registration()).pushManager.getSubscription()
  if (sub) {
    await supabase.rpc('push_remove', { p_endpoint: sub.endpoint })
    await sub.unsubscribe()
  }
  return 'off'
}
