export function getOrCreateCartSession(): string {
  if (typeof window === 'undefined') return ''
  const key = 'cart_session'
  let sid = localStorage.getItem(key)
  if (!sid) {
    const rand = Math.random().toString(36).slice(2)
    const now = Date.now().toString(36)
    sid = `guest_${now}_${rand}`
    localStorage.setItem(key, sid)
  }
  return sid
}

export function clearCartSession(): void {
  if (typeof window === 'undefined') return
  const key = 'cart_session'
  localStorage.removeItem(key)
}

export function resetCartSession(): string {
  if (typeof window === 'undefined') return ''
  clearCartSession()
  return getOrCreateCartSession()
}