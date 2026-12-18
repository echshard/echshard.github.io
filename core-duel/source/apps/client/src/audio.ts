// 효과음·배경음: 파일 없이 Web Audio로 직접 합성한다 (원작 소리는 쓰지 않음)
type Track = 'menu' | 'duel' | null;

let ctx: AudioContext | null = null;
let master: GainNode;
let sfxBus: GainNode;
let bgmBus: GainNode;
let reverb: ConvolverNode;
let sfxVol = 0.7;
let bgmVol = 0.35;
let wanted: Track = null;
let playing: Track = null;
let bgmTimer = 0;
let nextBar = 0;
let bar = 0;

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  // 짧은 잔향 (무작위 감쇠 잡음으로 만든 임펄스)
  reverb = ctx.createConvolver();
  const len = ctx.sampleRate * 1.8;
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  reverb.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.28;
  reverb.connect(wet).connect(master);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = sfxVol;
  sfxBus.connect(master);
  sfxBus.connect(reverb);
  bgmBus = ctx.createGain();
  bgmBus.gain.value = bgmVol;
  bgmBus.connect(master);
  bgmBus.connect(reverb);
  return ctx;
}

/** 브라우저는 사용자가 한 번 누르기 전까지 소리를 막는다: 첫 입력에서 깨운다 */
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') void c.resume();
  if (wanted && playing !== wanted) startBgm(wanted);
}
if (typeof window !== 'undefined') {
  const wake = () => unlockAudio();
  window.addEventListener('pointerdown', wake, { capture: true });
  window.addEventListener('keydown', wake, { capture: true });
}

export function setVolumes(sfx: number, bgm: number) {
  sfxVol = sfx;
  bgmVol = bgm;
  if (!ctx) return;
  sfxBus.gain.setTargetAtTime(sfx, ctx.currentTime, 0.05);
  bgmBus.gain.setTargetAtTime(bgm, ctx.currentTime, 0.2);
  if (bgm === 0) stopBgm();
  else if (wanted && playing !== wanted) startBgm(wanted);
}

/* ───────── 소리 재료 ───────── */
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

function tone(o: { f: number; f2?: number; t?: number; dur: number; type?: OscillatorType; vol?: number; a?: number; bus?: GainNode; detune?: number; q?: number; cutoff?: number }) {
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t = (o.t ?? c.currentTime) + 0.002;
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
  if (o.detune) osc.detune.value = o.detune;
  const g = c.createGain();
  const vol = o.vol ?? 0.3;
  const a = o.a ?? 0.005;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  let node: AudioNode = osc;
  if (o.cutoff) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.cutoff;
    f.Q.value = o.q ?? 0.7;
    osc.connect(f);
    node = f;
  }
  node.connect(g).connect(o.bus ?? sfxBus);
  osc.start(t);
  osc.stop(t + o.dur + 0.05);
}

function noise(o: { t?: number; dur: number; vol?: number; from: number; to?: number; type?: BiquadFilterType; q?: number; bus?: GainNode; a?: number }) {
  const c = ensure();
  if (!c || c.state !== 'running') return;
  const t = (o.t ?? c.currentTime) + 0.002;
  const len = Math.ceil(c.sampleRate * (o.dur + 0.05));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = o.type ?? 'bandpass';
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.from, t);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.vol ?? 0.3, t + (o.a ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(f).connect(g).connect(o.bus ?? sfxBus);
  src.start(t);
  src.stop(t + o.dur + 0.05);
}

const now = () => ensure()?.currentTime ?? 0;

/* ───────── 효과음 ───────── */
export const sfx = {
  /** 버튼 */
  click() {
    tone({ f: 1400, f2: 900, dur: 0.06, type: 'triangle', vol: 0.08 });
  },
  /** 카드를 고르거나 올려 둘 때 */
  pick() {
    tone({ f: 880, f2: 1320, dur: 0.08, type: 'sine', vol: 0.1 });
  },
  /** 카드를 필드에 놓기 */
  place() {
    noise({ dur: 0.12, from: 2200, to: 600, vol: 0.18, type: 'bandpass', q: 0.8 });
    tone({ f: 180, f2: 90, dur: 0.12, type: 'sine', vol: 0.22 });
  },
  draw() {
    noise({ dur: 0.18, from: 900, to: 4000, vol: 0.12, type: 'bandpass', q: 1.4 });
  },
  /** 일반·특수 소환 */
  summon() {
    const t = now();
    noise({ t, dur: 0.35, from: 400, to: 3200, vol: 0.14, type: 'bandpass', q: 1.2 });
    tone({ t, f: 220, f2: 440, dur: 0.3, type: 'sawtooth', vol: 0.08, cutoff: 1800 });
    tone({ t: t + 0.18, f: 660, dur: 0.35, type: 'triangle', vol: 0.12 });
  },
  /** 엑스트라 덱 소환: 상승음 + 울림 */
  xsummon() {
    const t = now();
    noise({ t, dur: 0.8, from: 200, to: 5000, vol: 0.16, type: 'bandpass', q: 1.5, a: 0.4 });
    [0, 4, 7, 12].forEach((n, i) => tone({ t: t + 0.5 + i * 0.06, f: midi(64 + n), dur: 0.9, type: 'triangle', vol: 0.09 }));
    tone({ t: t + 0.5, f: 82, dur: 0.9, type: 'sine', vol: 0.3 });
  },
  /** 에이스 등장: 묵직한 울림 */
  boss() {
    const t = now();
    tone({ t, f: 55, f2: 41, dur: 1.6, type: 'sine', vol: 0.45 });
    noise({ t, dur: 1.2, from: 3000, to: 200, vol: 0.2, type: 'lowpass', q: 0.5 });
    [0, 7, 12, 16].forEach((n, i) => tone({ t: t + 0.1 + i * 0.09, f: midi(57 + n), dur: 1.8, type: 'sawtooth', vol: 0.05, cutoff: 2400 }));
  },
  /** 효과 발동 (체인 1) */
  activate() {
    const t = now();
    tone({ t, f: 1046, dur: 0.25, type: 'triangle', vol: 0.12 });
    tone({ t: t + 0.07, f: 1568, dur: 0.3, type: 'sine', vol: 0.09 });
  },
  /** 체인이 쌓일 때: 번호가 높을수록 높은 음 */
  chain(n: number) {
    const t = now();
    const base = 60 + Math.min(n, 8) * 2;
    tone({ t, f: midi(base), dur: 0.5, type: 'square', vol: 0.05, cutoff: 2500 });
    tone({ t, f: midi(base + 7), dur: 0.5, type: 'triangle', vol: 0.1 });
    tone({ t: t + 0.08, f: midi(base + 12), dur: 0.6, type: 'sine', vol: 0.1 });
    noise({ t, dur: 0.3, from: 6000, to: 1500, vol: 0.06, type: 'highpass' });
  },
  /** 체인 처리 */
  resolve() {
    tone({ f: 784, f2: 523, dur: 0.22, type: 'triangle', vol: 0.1 });
  },
  /** 무효 */
  negate() {
    const t = now();
    tone({ t, f: 330, f2: 110, dur: 0.45, type: 'sawtooth', vol: 0.12, cutoff: 1400 });
    noise({ t, dur: 0.35, from: 1200, to: 300, vol: 0.14, type: 'bandpass', q: 2 });
  },
  /** 공격: 휙 + 쾅 */
  attack() {
    const t = now();
    noise({ t, dur: 0.4, from: 600, to: 4000, vol: 0.18, type: 'bandpass', q: 1.2, a: 0.25 });
    tone({ t: t + 0.38, f: 120, f2: 40, dur: 0.35, type: 'sine', vol: 0.5 });
    noise({ t: t + 0.38, dur: 0.25, from: 3000, to: 200, vol: 0.25, type: 'lowpass' });
  },
  /** LP가 줄 때 */
  damage(amount: number) {
    const t = now();
    const ticks = Math.min(10, Math.max(3, Math.round(amount / 400)));
    for (let i = 0; i < ticks; i++) tone({ t: t + i * 0.045, f: 1200 - i * 40, dur: 0.04, type: 'square', vol: 0.04, cutoff: 3000 });
    tone({ t, f: 90, f2: 50, dur: 0.3, type: 'sine', vol: 0.3 });
  },
  heal() {
    [0, 4, 7].forEach((n, i) => tone({ t: now() + i * 0.06, f: midi(72 + n), dur: 0.3, type: 'sine', vol: 0.08 }));
  },
  /** 턴 시작 */
  turn(mine: boolean) {
    const t = now();
    const r = mine ? 62 : 57;
    [0, 7, 12].forEach((n, i) => tone({ t: t + i * 0.08, f: midi(r + n), dur: 0.5, type: 'triangle', vol: 0.11 }));
    noise({ t, dur: 0.5, from: 300, to: 2500, vol: 0.08, type: 'bandpass', a: 0.2 });
  },
  phase() {
    tone({ f: 660, dur: 0.1, type: 'sine', vol: 0.06 });
  },
  win() {
    const t = now();
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone({ t: t + i * 0.09, f: midi(60 + n), dur: 0.9, type: 'triangle', vol: 0.1 }));
    tone({ t: t + 0.6, f: midi(48), dur: 1.6, type: 'sawtooth', vol: 0.06, cutoff: 1600 });
  },
  lose() {
    const t = now();
    [12, 8, 5, 0].forEach((n, i) => tone({ t: t + i * 0.18, f: midi(57 + n), dur: 0.7, type: 'triangle', vol: 0.09 }));
    tone({ t: t + 0.7, f: midi(33), dur: 1.4, type: 'sine', vol: 0.3 });
  },
};

/* ───────── 배경음 ───────── */
// 4마디 진행을 반복한다. 마디마다 화음(패드) + 8분 아르페지오 + 베이스 + 북
const SONGS: Record<'menu' | 'duel', { bpm: number; chords: number[][]; bass: number[]; drums: boolean; arpType: OscillatorType }> = {
  // 잔잔한 D장조 계열: D - Bm - G - A
  menu: { bpm: 84, chords: [[62, 66, 69, 74], [59, 62, 66, 71], [55, 59, 62, 67], [57, 61, 64, 69]], bass: [38, 35, 31, 33], drums: false, arpType: 'triangle' },
  // 긴장감 있는 A단조: Am - F - G - Em(→E)
  duel: { bpm: 112, chords: [[57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67], [52, 56, 59, 64]], bass: [33, 29, 31, 28], drums: true, arpType: 'sawtooth' },
};

function scheduleBar(track: 'menu' | 'duel', t0: number) {
  const song = SONGS[track];
  const beat = 60 / song.bpm;
  const ci = bar % song.chords.length;
  const chord = song.chords[ci];
  // 패드
  for (const n of chord) tone({ t: t0, f: midi(n), dur: beat * 4.1, type: 'sawtooth', vol: 0.018, a: beat * 0.8, cutoff: track === 'duel' ? 1400 : 900, bus: bgmBus, detune: Math.random() * 8 - 4 });
  // 베이스
  for (let b = 0; b < 4; b++) {
    if (track === 'menu' && b % 2) continue;
    tone({ t: t0 + b * beat, f: midi(song.bass[ci]), dur: beat * (track === 'menu' ? 1.9 : 0.9), type: 'triangle', vol: 0.11, bus: bgmBus, cutoff: 600 });
  }
  // 아르페지오 (8분음표)
  const pattern = track === 'duel' ? [0, 2, 1, 3, 2, 1, 3, 2] : [0, 1, 2, 3, 2, 1, 2, 3];
  for (let i = 0; i < 8; i++) {
    const n = chord[pattern[i]] + 12;
    tone({ t: t0 + i * (beat / 2), f: midi(n), dur: beat * 0.45, type: song.arpType, vol: track === 'duel' ? 0.022 : 0.03, bus: bgmBus, cutoff: track === 'duel' ? 2600 : 2000 });
  }
  // 북: 킥은 1·3박, 스네어는 2·4박, 하이햇은 8분
  if (song.drums) {
    for (let b = 0; b < 4; b++) {
      const tb = t0 + b * beat;
      if (b % 2 === 0) tone({ t: tb, f: 110, f2: 40, dur: 0.22, type: 'sine', vol: 0.22, bus: bgmBus });
      else noise({ t: tb, dur: 0.16, from: 1800, vol: 0.06, type: 'bandpass', q: 0.7, bus: bgmBus });
      noise({ t: tb + beat / 2, dur: 0.04, from: 8000, vol: 0.025, type: 'highpass', bus: bgmBus });
    }
  }
  bar++;
  return beat * 4;
}

function startBgm(track: 'menu' | 'duel') {
  const c = ensure();
  if (!c || c.state !== 'running' || bgmVol === 0) return;
  stopBgm();
  playing = track;
  bar = 0;
  nextBar = c.currentTime + 0.1;
  const loop = () => {
    if (!ctx || playing !== track) return;
    while (nextBar < ctx.currentTime + 1.2) nextBar += scheduleBar(track, nextBar);
    bgmTimer = window.setTimeout(loop, 300);
  };
  loop();
}

function stopBgm() {
  window.clearTimeout(bgmTimer);
  playing = null;
}

/** 화면에 맞는 배경음 (홈 / 듀얼 / 없음) */
export function setBgm(track: Track) {
  wanted = track;
  if (!track) return stopBgm();
  if (playing === track) return;
  if (ctx && ctx.state === 'running') startBgm(track);
}
