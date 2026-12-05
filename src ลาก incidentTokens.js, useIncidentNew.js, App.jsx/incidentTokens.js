// รหัสลับของรายงานแบบไม่ระบุตัวตน เก็บเฉพาะในเครื่องนี้ ฐานข้อมูลไม่รู้ว่าเป็นของใคร
const KEY = 'incident-tokens'

export function readIncidentTokens() {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(t) ? t.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function addIncidentToken(token) {
  try {
    const all = [...readIncidentTokens().filter((x) => x !== token), token]
    localStorage.setItem(KEY, JSON.stringify(all.slice(-50)))
  } catch {
    /* ไม่มี storage ก็ยังส่งได้ แต่จะกลับมาดูสถานะเรื่องที่ส่งแบบไม่ระบุตัวตนไม่ได้ */
  }
}

export function newIncidentToken() {
  const a = new Uint8Array(16)
  crypto.getRandomValues(a)
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('') // 32 ตัวอักษร
}
