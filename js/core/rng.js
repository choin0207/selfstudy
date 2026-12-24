const encoder = new TextEncoder()
export function fnv1a32(str) {
  let h = 2166136261
  for (const byte of encoder.encode(str)) h = Math.imul(h ^ byte, 16777619)
  return h >>> 0
}
export function makeRng(seed) {
  let state = seed >>> 0
  function u32() {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ state >>> 15, state | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return (t ^ t >>> 14) >>> 0
  }
  const int = (lo, hi) => lo + Math.floor(u32() / 4294967296 * (hi - lo + 1))
  function shuffle(arr) {
    const a = [...arr]
    for (let i = a.length - 1; i > 0; i--) {
      const j = int(0, i)
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  return { u32, int, pick: a => a[int(0, a.length - 1)], shuffle }
}
