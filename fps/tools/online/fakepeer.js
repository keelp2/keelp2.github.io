// Fake PeerJS over BroadcastChannel: lets two tabs of the same origin play an online match without the PeerJS cloud server.
(() => { const ch = new BroadcastChannel('fakepeer'), peers = {}, conns = {}; let seq = 0;
  const rid = () => Math.random().toString(36).slice(2, 10);
  class Ev { constructor() { this._h = {}; } on(e, f) { (this._h[e] || (this._h[e] = [])).push(f); return this; } off() {} emit(e, ...a) { for (const f of this._h[e] || []) try { f(...a); } catch (x) { console.error('fakepeer handler', e, x); } } }
  class Conn extends Ev { constructor(peer, remote, cid, metadata, reliable) { super(); this.peer = remote; this._me = peer; this.connectionId = cid; this.metadata = metadata; this.reliable = reliable !== false; this.open = false; conns[cid + '@' + peer.id] = this; }
    send(d) { if (!this.open) return; ch.postMessage({ t: 'd', cid: this.connectionId, to: this.peer, d: JSON.parse(JSON.stringify(d)) }); }
    close() { if (!this.open) return; this.open = false; ch.postMessage({ t: 'c', cid: this.connectionId, to: this.peer }); setTimeout(() => this.emit('close'), 0); } }
  class FakePeer extends Ev { constructor(id) { super(); this.id = id || ('p' + rid()); this.destroyed = false; this.disconnected = false; this.open = false; peers[this.id] = this; ch.postMessage({ t: 'hello', id: this.id }); setTimeout(() => { this.open = true; this.emit('open', this.id); }, 30); }
    connect(to, o = {}) { const cid = 'c' + rid() + (seq++); const c = new Conn(this, to, cid, o.metadata, o.reliable); ch.postMessage({ t: 'conn', from: this.id, to, cid, md: o.metadata || null, rel: o.reliable !== false }); c._pending = setTimeout(() => { if (!c.open) this.emit('error', { type: 'peer-unavailable', message: 'Could not connect to peer ' + to }); }, 4000); return c; }
    destroy() { this.destroyed = true; for (const k in conns) if (conns[k]._me === this) conns[k].close(); delete peers[this.id]; } disconnect() { this.disconnected = true; } reconnect() { this.disconnected = false; } }
  ch.onmessage = ({ data: m }) => {
    if (m.t === 'conn') { const P = peers[m.to]; if (!P || P.destroyed) return; const c = new Conn(P, m.from, m.cid, m.md, m.rel); c.open = true; P.emit('connection', c); setTimeout(() => c.emit('open'), 0); ch.postMessage({ t: 'ack', cid: m.cid, to: m.from }); }
    else if (m.t === 'ack') { const c = conns[m.cid + '@' + m.to]; if (c) { clearTimeout(c._pending); c.open = true; c.emit('open'); } }
    else if (m.t === 'd') { const c = conns[m.cid + '@' + m.to]; if (c && c.open) c.emit('data', m.d); }
    else if (m.t === 'c') { const c = conns[m.cid + '@' + m.to]; if (c && c.open) { c.open = false; c.emit('close'); } } };
  Object.defineProperty(window, 'Peer', { get: () => FakePeer, set: () => {}, configurable: false }); })();
