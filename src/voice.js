// Talking with your team while you fly. Voices go straight from one player's browser to the other's;
// the team server introduces them, and carries the sound itself only when they cannot reach each other (voiceline.js). Two players are introduced only when both have voice on,
// because a direct line shows each of them the other's internet address.
// The microphone opens only when a player turns voice on, and is let go completely when voice is
// turned off. There are two ways to talk: hold a key, and only then sound is sent; or an open call,
// where the line stays open like a telephone until the player mutes it. Nothing is recorded.
import { Tap, Ear } from './voiceline.js';

const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }]; // tells a browser its own public address, so that friends can reach it
const text = (v, max) => typeof v === 'string' && v.length <= max;

export class Voice {
  // on: { send(d, to), sound(ids, bytes), changed(soft), trouble(id), ctx() }. soft: only who is speaking changed
  // free: an open call. shut: I muted my microphone. away: the page is hidden or on the title, so nothing is sent
  constructor(on) { this.on = on; this.state = 'off'; this.mic = null; this.peers = new Map(); this.quiet = new Set(); this.live = false; this.free = false; this.shut = false; this.away = false; this.hushed = false; this.volume = 1; this.token = ''; this.waiting = 0; this.here = new Set(); setInterval(() => this.seek(), 5000); }
  get can() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.RTCPeerConnection); }
  get enabled() { return this.state === 'on'; }

  async turnOn(me) {
    if (this.state !== 'off') return this.state; if (!this.can) return 'cannot'; const turn = ++this.waiting; this.state = 'asking'; this.on.changed();
    let mic; try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { if (turn === this.waiting) { this.state = 'off'; this.on.changed(); } return e.name === 'NotFoundError' ? 'none' : 'refused'; }
    if (turn !== this.waiting) { mic.getTracks().forEach((t) => t.stop()); return 'off'; } // turned off again while the browser was asking
    this.mic = mic; this.track = mic.getAudioTracks()[0]; this.track.enabled = false; this.track.onended = () => this.turnOff(); this.me = me; this.token = Math.random().toString(36).slice(2, 10); this.state = 'on'; this.shut = false; this.hello(); this.gate(); this.on.changed(); return 'on';
  }
  turnOff() {
    this.waiting++; if (this.state === 'on') this.on.send({ off: 1 }); this.live = this.shut = false; this.deafen(); for (const id of [...this.peers.keys()]) this.close(id);
    if (this.mic) this.mic.getTracks().forEach((t) => { t.onended = null; t.stop(); }); this.mic = this.track = null; this.state = 'off'; this.on.changed();
  }
  // lone: I have no line to that friend yet
  hello(to) { if (this.enabled) this.on.send(to && !this.peers.has(to) ? { on: this.token, lone: 1 } : { on: this.token }, to); }
  // An introduction can get lost on a poor line, and a line can end on one side only: ask again until there is one.
  seek() { if (this.enabled) for (const id of this.here) if (id !== this.me && !this.peers.has(id)) this.hello(id); }
  // we joined, or came back after the line dropped
  joined(me) { this.me = me; this.hello(); }

  hold(down) { if (this.free) return; const live = !!down && this.enabled && !this.away; if (live === this.live) return; if (this.track) this.track.enabled = live; this.speak(live); }
  setFree(v) { v = !!v; if (v === this.free) return; this.hold(false); this.free = v; this.shut = false; if (this.live) this.speak(false); this.gate(); this.on.changed(); }
  setShut(v) { v = !!v; if (!this.enabled || !this.free || v === this.shut) return; this.shut = v; this.gate(); this.live = false; if (this.tap) this.tap.live = false; this.tell(); this.on.changed(); }
  rest(v) { v = !!v; if (v === this.away) return; this.away = v; if (this.free) { this.gate(); if (v && this.live) this.speak(false); } else if (v) this.hold(false); }
  // in an open call the microphone sends unless something closes it
  gate() { if (!this.enabled) return; const on = this.free && !this.shut && !this.away; this.track.enabled = on; if (on) this.listen(); else this.deafen(); }
  tell(to) { if (this.enabled) this.on.send({ talk: this.live ? 1 : 0, m: this.free && this.shut ? 1 : 0 }, to); }
  speak(live) { this.live = live; if (this.tap) this.tap.live = live; this.tell(); this.on.changed(true); }
  // An open call has no key to show who is speaking, so listen for a voice that stands out from the room. It only lights the dot.
  listen() {
    if (this.ear) return; const c = this.on.ctx(); if (!c) return; const from = c.createMediaStreamSource(this.mic), a = c.createAnalyser(), d = new Float32Array(1024); a.fftSize = 1024; from.connect(a); let room = 0.01, last = -1e9;
    const timer = setInterval(() => { a.getFloatTimeDomainData(d); let e = 0; for (const v of d) e += v * v; e = Math.sqrt(e / d.length); const now = performance.now(); if (e > Math.max(0.012, room * 2.5)) last = now; room += (e - room) * (e < room ? 0.2 : 0.004); const live = now - last < 700; if (live !== this.live) this.speak(live); }, 100);
    this.ear = () => { clearInterval(timer); from.disconnect(); };
  }
  deafen() { if (this.ear) { this.ear(); this.ear = null; } }
  hush(all) { this.hushed = all; for (const [id, p] of this.peers) { p.sound.muted = all || this.quiet.has(id); this.level(id, p); } }
  loud(v) { this.volume = v; for (const [id, p] of this.peers) { p.sound.volume = v; this.level(id, p); } }
  level(id, p) { if (p.ear) p.ear.loud(this.hushed || this.quiet.has(id) ? 0 : this.volume); }
  mute(id, v) { if (v) this.quiet.add(id); else this.quiet.delete(id); this.hush(this.hushed); this.on.changed(); }
  // 'talk', 'on' (connected), 'wait' (being connected) or ''
  of(id) { if (id === this.me) return this.live ? 'talk' : this.enabled ? 'on' : ''; const p = this.peers.get(id); return !p ? '' : p.pc.connectionState !== 'connected' && !p.relay ? 'wait' : p.talk && !this.quiet.has(id) ? 'talk' : 'on'; }
  get someone() { for (const id of this.peers.keys()) if (this.of(id) === 'talk') return !this.hushed; return false; }

  // who is in the air now
  roster(ids) { const here = this.here = new Set(ids); for (const id of [...this.peers.keys()]) if (!here.has(id)) this.close(id); }
  close(id) { const p = this.peers.get(id); if (!p) return; this.peers.delete(id); clearTimeout(p.later); clearTimeout(p.slow); clearTimeout(p.soon); p.pc.onconnectionstatechange = p.pc.ontrack = p.pc.onicecandidate = null; p.pc.close(); p.sound.srcObject = null; if (p.ear) p.ear.stop(); this.round(); this.on.changed(); }

  // The way round: used from the moment a direct line takes too long until there is one.
  relay(id, on) { const p = this.peers.get(id); if (!p || !!p.relay === on) return; p.relay = on; this.round(); if (on) this.tell(id); this.on.changed(); }
  round() { // the microphone is tapped only while somebody needs it
    const need = this.enabled && [...this.peers.values()].some((p) => p.relay); if (!need) { if (this.tap) { this.tap.stop(); this.tap = null; } return; } if (this.tap) return; const c = this.on.ctx(); if (!c || !c.audioWorklet) return;
    this.tap = new Tap(c, this.mic, (b) => { const to = []; for (const [id, p] of this.peers) if (p.relay) to.push(id); if (to.length) this.on.sound(to, b); }, () => { this.tap = null; setTimeout(() => this.round(), 3000); }); this.tap.live = this.live;
  }
  sound(id, b) { const p = this.peers.get(id), c = this.on.ctx(); if (!this.enabled || !p || !c) return; if (!p.ear) { p.ear = new Ear(c); this.level(id, p); } p.ear.take(b); }

  open(id, token, tries = 0) {
    const was = this.peers.get(id), kept = was && was.token === token ? { relay: was.relay, talk: was.talk, shut: was.shut } : {}; this.close(id); const pc = new RTCPeerConnection({ iceServers: ICE }), p = { pc, token, tries, born: performance.now(), talk: false, shut: false, out: [], early: [], sound: new Audio(), ...kept }; p.sound.autoplay = true; p.sound.playsInline = true; p.sound.muted = this.hushed || this.quiet.has(id); p.sound.volume = this.volume; this.peers.set(id, p); this.round();
    pc.addTrack(this.track, this.mic);
    pc.ontrack = (e) => { p.sound.srcObject = e.streams[0] || new MediaStream([e.track]); const play = () => p.sound.play().catch((e) => { if (e.name === 'NotAllowedError') for (const n of ['pointerup', 'keydown']) addEventListener(n, play, { once: true }); }); play(); }; // a browser that wants a touch first gets the next one
    pc.onicecandidate = (e) => { if (!e.candidate) return; p.out.push(e.candidate.toJSON()); p.later ||= setTimeout(() => { p.later = 0; while (p.out.length) this.on.send({ ice: p.out.splice(0, 12), for: token }, id); }, 180); }; // in bundles, to stay under the server's speed limit
    const failed = () => { if (this.peers.get(id) !== p) return; this.relay(id, true); clearTimeout(p.slow); clearTimeout(p.soon); if (p.tries < 1 && this.me < id) return this.call(id, token, p.tries + 1); pc.onconnectionstatechange = null; pc.close(); const c = this.on.ctx(); if (p.tries >= 1 && !(c && c.audioWorklet)) this.on.trouble(id); };
    pc.onconnectionstatechange = () => { const s = pc.connectionState; if (s === 'connected') { clearTimeout(p.slow); clearTimeout(p.soon); p.tries = 0; this.relay(id, false); this.tell(id); } if (s === 'disconnected') { clearTimeout(p.soon); p.soon = setTimeout(() => this.relay(id, true), 1500); } if (s === 'failed') failed(); this.on.changed(); };
    p.slow = setTimeout(failed, 20000); p.soon = setTimeout(() => { if (this.peers.get(id) === p) this.relay(id, true); }, 4000); this.on.changed(); return p;
  }
  // The one whose id sorts first makes the call, so two never call each other at once.
  async call(id, token, tries = 0) { const p = this.open(id, token, tries); try { await p.pc.setLocalDescription(); this.on.send({ sdp: p.pc.localDescription.sdp, type: 'offer', for: token, from: this.token, n: tries }, id); } catch { this.close(id); } }

  // a message from a friend's browser: check everything
  async hear(id, d) {
    if (!this.enabled || !d || typeof d !== 'object' || id === this.me) return; let p = this.peers.get(id);
    if (d.off) return this.close(id);
    if ('talk' in d) { if (p) { const was = p.shut; p.talk = !!d.talk; p.shut = !!d.m; this.on.changed(was === p.shut); } return; }
    if (text(d.on, 12)) { if (p && p.token === d.on && (d.lone ? performance.now() - p.born < 8000 : p.pc.connectionState !== 'failed')) return; if (this.me < id) this.call(id, d.on); else this.hello(id); return; } // they have voice on: call them, or let them call us
    if (d.for !== this.token) return; // meant for an earlier visit
    try {
      if (d.type === 'offer' && text(d.sdp, 5500) && text(d.from, 12) && id < this.me) {
        p = this.open(id, d.from, d.n === 1 ? 1 : 0); await p.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp }); await p.pc.setLocalDescription(); this.on.send({ sdp: p.pc.localDescription.sdp, type: 'answer', for: d.from }, id);
      } else if (d.type === 'answer' && text(d.sdp, 5500) && p && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp });
      else if (Array.isArray(d.ice) && p) { p.early.push(...d.ice.slice(0, 12)); if (p.early.length > 60) p.early.length = 60; }
      if (p && p.pc.remoteDescription) for (const c of p.early.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
    } catch { if (p && this.peers.get(id) === p) this.close(id); }
  }
}
