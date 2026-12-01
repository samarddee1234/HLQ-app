// รหัสลับของแชตนิรนาม เก็บเฉพาะในเครื่องนี้ ฐานข้อมูลไม่รู้ว่าเป็นของใคร
const KEY = 'chat-tokens'

export function readChatTokens() {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(t) ? t.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function addChatToken(token) {
  try {
    const all = [...readChatTokens().filter((x) => x !== token), token]
    localStorage.setItem(KEY, JSON.stringify(all.slice(-50)))
  } catch {
    /* ไม่มี storage ก็ยังส่งได้ แต่จะกลับมาเปิดแชตนิรนามเดิมไม่ได้ */
  }
}

export function newChatToken() {
  const a = new Uint8Array(16)
  crypto.getRandomValues(a)
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('') // 32 ตัวอักษร
}
