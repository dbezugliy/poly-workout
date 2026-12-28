// Links phones that share a code. Messages pass through HiveMQ's public MQTT broker, encrypted with a key
// made from the code, so the broker only sees scrambled text. Weights are never sent.
import { BY_ID, sectionOf } from './exercises.js'
import { addDare } from './dare.js'
import { safeLook } from './rig-look.js'

const BROKER = 'wss://broker.hivemq.com:8884/mqtt', LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => LETTERS[b % 32]).join('')
export const cleanCode = (t) => { const c = t.toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 10 && [...c].every((x) => LETTERS.includes(x)) ? c : null }
export const showCode = (c) => c.slice(0, 5) + '-' + c.slice(5)

const b64 = (u8) => btoa(String.fromCharCode(...u8)), un64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0))
export async function keysFor(code) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits'])
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('poly-workout-buddy'), iterations: 150000 }, base, 384))
  return { topic: 'pw' + [...bits.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) }
}
export async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))))
  const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12); return b64(all)
}
export async function unseal(key, text) {
  try { const u = un64(text); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12)))) } catch { return null }
}
/** Keeps only what is expected from another phone. */
export function readMessage(m) {
  if (!m || typeof m.id !== 'string' || !m.id || typeof m.name !== 'string' || !Number.isFinite(m.t)) return null
  const out = { id: m.id.slice(0, 40), name: m.name.trim().slice(0, 14) || 'Buddy', t: Math.min(m.t, Date.now() + 6e4), k: ['hi', 'now', 'done', 'bye'].includes(m.k) ? m.k : null }
  if (!out.k) return null
  if (m.look) out.look = safeLook(m.look)
  if (out.k === 'now') {
    const sec = sectionOf(String(m.section)), int = (v, a, b) => Math.max(a, Math.min(b, Math.round(v) || a))
    const list = (Array.isArray(m.list) ? m.list : []).slice(0, 12).filter((x) => x && (Object.hasOwn(BY_ID, x.ex) || addDare(x.dare)?.id === x.ex)).slice(0, sec ? 12 : 0).map((x) => ({ ex: x.ex, n: int(x.n, 1, 999), reps: int(x.reps, 1, 3600), ...(x.fail ? { fail: true } : {}) }))
    if (!list.length) return null
    Object.assign(out, { section: sec.id, list, lifting: !!m.lifting })
  }
  return out
}

// ---- the little of MQTT 3.1.1 that is needed: connect, subscribe, publish, ping
const utf = (t) => { const b = new TextEncoder().encode(t); return [b.length >> 8, b.length & 255, ...b] }
export function packet(type, body) {
  const len = []; let n = body.length
  do { len.push((n & 127) | (n > 127 ? 128 : 0)); n >>= 7 } while (n)
  return Uint8Array.from([type, ...len, ...body])
}
/** Splits received bytes into whole packets, and what is left over. */
export function packets(buf) {
  const out = []; let at = 0
  while (at + 1 < buf.length) {
    let n = 0, shift = 0, i = at + 1, b
    do { b = buf[i++]; if (b === undefined || shift > 21) return { out, rest: buf.slice(at) }; n += (b & 127) << shift; shift += 7 } while (b & 128)
    if (i + n > buf.length) break
    out.push({ type: buf[at] >> 4, flags: buf[at] & 15, body: buf.slice(i, i + n) }); at = i + n
  }
  return { out, rest: buf.slice(at) }
}
const publish = (topic, text) => packet(0x31, [...utf(topic), ...new TextEncoder().encode(text)])   // 1: the broker keeps the latest

export class Link {
  constructor(code, onMessage, onState) {
    Object.assign(this, { code, onMessage, onState, up: false, waiting: new Map(), tries: 0 })
    this.ready = keysFor(code).then((k) => { this.keys = k; this.open() })
  }
  open() {
    if (this.closed || !this.keys) return
    clearTimeout(this.again); clearInterval(this.beat)
    if (this.ws) { this.ws.onclose = this.ws.onmessage = null; this.ws.close() }
    const ws = (this.ws = new WebSocket(BROKER, 'mqtt')); ws.binaryType = 'arraybuffer'
    let rest = new Uint8Array(0), heard = Date.now()
    const who = [...crypto.getRandomValues(new Uint8Array(10))].map((b) => b.toString(16).padStart(2, '0')).join('')
    ws.onopen = () => ws.send(packet(0x10, [...utf('MQTT'), 4, 2, 0, 90, ...utf(who)]))
    ws.onclose = () => { clearInterval(this.beat); this.state(false); if (!this.closed) this.again = setTimeout(() => this.open(), Math.min(60000, 2000 * 2 ** this.tries++)) }
    ws.onmessage = async (e) => {
      heard = Date.now()
      const add = new Uint8Array(e.data), all = new Uint8Array(rest.length + add.length); all.set(rest); all.set(add, rest.length)
      const got = packets(all); rest = got.rest
      for (const p of got.out) {
        if (p.type === 2) {
          if (p.body[1]) { ws.close(); return }
          this.tries = 0
          ws.send(packet(0x82, [0, 1, ...utf(`${this.keys.topic}/+/+`), 0]))
          this.beat = setInterval(() => { if (Date.now() - heard > 100000) ws.close(); else ws.send(packet(0xc0, [])) }, 40000)
          this.state(true); this.flush()
        }
        if (p.type === 3) {
          const skip = 2 + (p.body[0] << 8) + p.body[1] + (p.flags & 6 ? 2 : 0)
          const m = readMessage(await unseal(this.keys.key, new TextDecoder().decode(p.body.slice(skip))))
          if (m && !this.closed) this.onMessage(m)
        }
      }
    }
  }
  state(up) { if (up !== this.up && !this.closed) { this.up = up; this.onState(up) } }
  /** After the phone was asleep the old connection may be dead without saying so. */
  wake() { this.tries = 0; this.open() }
  flush() { for (const [topic, text] of this.waiting) { this.ws.send(publish(topic, text)); this.waiting.delete(topic) } }
  /** Sends now, or as soon as there is a connection. Each phone has a greeting and a latest state on the broker. */
  async send(obj) {
    await this.ready
    const at = `${this.keys.topic}/${obj.id}/`, text = await seal(this.keys.key, { ...obj, t: Date.now() })
    if (obj.k === 'bye') this.waiting.set(at + 'hi', '')
    this.waiting.set(at + (obj.k === 'hi' ? 'hi' : 'now'), text)
    if (this.up && this.ws.readyState === 1) this.flush()
  }
  close() { this.closed = true; clearTimeout(this.again); clearInterval(this.beat); this.ws?.close() }
}
