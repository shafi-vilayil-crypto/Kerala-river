// The line between a computer and the phone that steers it. The server only introduces the two (server/worker.js,
// Pad). Then they talk straight to each other over the Wi-Fi, without waiting for lost messages: every message holds
// everything, so the next one makes up for it. Where no direct line can be made, the server passes messages on.
const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }], text = (v, max) => typeof v === 'string' && v.length <= max;
export const PAD_CODE = /^[A-HJ-NP-Z2-9]{10}$/;
export function padCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(10)); return [...b].map((v) => A[v % 32]).join(''); }
export const padKey = () => [...crypto.getRandomValues(new Uint8Array(8))].map((v) => v.toString(16).padStart(2, '0')).join('');

export class Link {
  // as: 'screen' or 'phone'. on: { hear(message), changed() }
  constructor(as, code, key, on) { this.as = as; this.code = code; this.key = key; this.on = on; this.there = false; this.over = ''; this.known = false; this.wait = 500; this.tries = 0; this.shut = false; this.dial(); }
  get way() { return this.direct ? 'direct' : this.there && this.ws && this.ws.readyState === 1 ? 'server' : 'none'; }
  get direct() { return !!this.fast && this.fast.readyState === 'open'; }

  dial() {
    if (this.shut) return; clearTimeout(this.again); const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/pad/${this.code}?as=${this.as}&k=${this.key}`);
    ws.onopen = () => { this.wait = 500; this.known = true; this.on.changed(); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return; if (m.t === 'no') { this.over = 'taken'; this.close(); this.on.changed(); } else if (m.t === 'there') { this.there = !!m.v; if (this.there) this.want(); else if (!this.direct) this.hang(); this.on.changed(); } else if (m.t === 'want') { if (this.as === 'screen') { this.tries = 0; this.offer(); } } else if (m.t === 'rtc') this.meet(m); else this.on.hear(m); };
    ws.onclose = (e) => { if (this.ws !== ws || this.shut) return; this.there = false; if (e.code === 4001) { this.over = 'moved'; this.close(); return this.on.changed(); } this.again = setTimeout(() => this.dial(), this.wait); this.wait = Math.min(this.wait * 2, 8000); this.on.changed(); };
  }
  // fast: may get lost, never waits
  send(m, fast) { const s = JSON.stringify(m), c = fast ? this.fast : this.slow; if (c && c.readyState === 'open') { if (!fast || c.bufferedAmount < 2000) try { c.send(s); return true; } catch { /* closing */ } } return this.post(s); }
  post(s) { if (!this.there || !this.ws || this.ws.readyState !== 1) return false; if (typeof s !== 'string') s = JSON.stringify(s); this.ws.send(s); return true; }

  // ---- the direct line. The phone asks for it, the computer calls, the phone answers
  want() { if (this.as === 'phone' && !this.direct) this.post({ t: 'want' }); }
  stuck() { this.hang(); this.on.changed(); this.want(); }
  open(id) {
    this.hang(); const pc = this.pc = new RTCPeerConnection({ iceServers: ICE }); this.id = id; this.early = [];
    pc.onicecandidate = (e) => { if (e.candidate && this.pc === pc) this.post({ t: 'rtc', ice: e.candidate.toJSON(), id }); };
    pc.onconnectionstatechange = () => { if (this.pc === pc && pc.connectionState === 'failed') this.fail(); };
    this.slowTimer = setTimeout(() => { if (this.pc === pc && !this.direct) this.fail(); }, 12000); return pc;
  }
  channel(c) { c.onmessage = (e) => { if (typeof e.data !== 'string' || e.data.length > 4000) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') this.on.hear(m); }; c.onopen = () => { clearTimeout(this.slowTimer); this.tries = 0; this.on.changed(); }; c.onclose = () => { if (c === this.fast) { this.hang(); this.on.changed(); if (this.as === 'screen' && this.there) this.fail(); } }; if (c.label === 'fast') this.fast = c; else this.slow = c; }
  fail() { this.hang(); this.on.changed(); if (this.as === 'screen' && this.there && this.tries++ < 3) this.retry = setTimeout(() => { if (this.there && !this.direct) this.offer(); }, 1500 * this.tries); }
  async offer() { if (!window.RTCPeerConnection) return; const id = Math.random().toString(36).slice(2, 10), pc = this.open(id); this.channel(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 })); this.channel(pc.createDataChannel('slow')); try { await pc.setLocalDescription(); this.post({ t: 'rtc', sdp: pc.localDescription.sdp, id }); } catch { /* the server's way stays */ } }
  async meet(m) {
    if (!text(m.id, 12) || !window.RTCPeerConnection) return;
    try {
      if (this.as === 'phone' && text(m.sdp, 5000)) { const pc = this.open(m.id); pc.ondatachannel = (e) => this.channel(e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await pc.setLocalDescription(); this.post({ t: 'rtc', sdp: pc.localDescription.sdp, id: m.id }); }
      else if (m.id !== this.id || !this.pc) return;
      else if (text(m.sdp, 5000) && this.pc.signalingState === 'have-local-offer') await this.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
      else if (m.ice && typeof m.ice === 'object' && this.early.length < 40) this.early.push(m.ice);
      const pc = this.pc; if (pc && pc.remoteDescription) for (const c of this.early.splice(0)) await pc.addIceCandidate(c).catch(() => {});
    } catch { /* a strange message, or one from an earlier call */ }
  }
  hang() { clearTimeout(this.slowTimer); clearTimeout(this.retry); const pc = this.pc; this.pc = this.fast = this.slow = null; this.early = []; if (pc) { pc.onicecandidate = pc.onconnectionstatechange = pc.ondatachannel = null; pc.close(); } }
  close() { this.shut = true; clearTimeout(this.again); this.hang(); if (this.ws) this.ws.close(); this.there = false; }
}

// What the phone can press. Its messages name these by their place in the list, and nothing else gets through.
export const HOLDS = ['flap', 'dive', 'talk'];
export const PRESSES = ['flap', 'dive', 'talk', 'sit', 'eat', 'letgo', 'view', 'pause', 'mute', 'river', 'board', 'journal', 'help', 'say1', 'say2', 'say3', 'say4', 'say5', 'say6', 'say7', 'say8'];
