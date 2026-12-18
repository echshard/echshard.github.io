import { useState } from 'react';
import { validateDeck } from '@core-duel/shared';
import { BANLIST, CARDS_BY_ID, CPU_DECK } from '../data';
import type { AppState } from '../store';

export interface LocalStart {
  decks: [{ main: number[]; extra: number[] }, { main: number[]; extra: number[] }];
  names: [string, string];
  first: 'random' | 0 | 1;
  hide: boolean;
  /** CPU 대전: CPU가 맡는 자리 */
  cpu?: 0 | 1;
}

/** 한 화면에서 둘이 번갈아 하는 대전 준비 */
export function LocalSetup({ state, onStart, busy }: { state: AppState; onStart: (s: LocalStart) => void; busy: boolean }) {
  const valid = state.decks.filter((d) => validateDeck(d, CARDS_BY_ID, BANLIST).ok);
  const first = valid[0]?.id ?? '';
  const [d0, setD0] = useState(valid.find((d) => d.id === state.selectedDeckId)?.id ?? first);
  const [d1, setD1] = useState(first);
  const [n0, setN0] = useState('플레이어 1');
  const [n1, setN1] = useState('플레이어 2');
  const [who, setWho] = useState<'random' | 0 | 1>('random');
  const [hide, setHide] = useState(true);

  if (valid.length === 0)
    return (
      <section className="lobby-local">
        <h2>한 화면 2인 대전</h2>
        <p className="bad-text">규칙에 맞는 덱이 없습니다. 덱 편집에서 먼저 덱을 완성하세요.</p>
      </section>
    );

  const deckSelect = (val: string, set: (v: string) => void, label: string) => (
    <label className="field-row">
      <span>{label}</span>
      <select value={val} onChange={(e) => set(e.target.value)}>
        {valid.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section className="lobby-local" aria-labelledby="local-title">
      <h2 id="local-title">한 화면 2인 대전</h2>
      <p className="muted">같은 컴퓨터에서 두 사람이 번갈아 조작합니다. 서버 없이 바로 할 수 있습니다.</p>
      <div className="local-grid">
        <label className="field-row">
          <span>1P 이름</span>
          <input className="text" value={n0} maxLength={12} onChange={(e) => setN0(e.target.value)} />
        </label>
        {deckSelect(d0, setD0, '1P 덱')}
        <label className="field-row">
          <span>2P 이름</span>
          <input className="text" value={n1} maxLength={12} onChange={(e) => setN1(e.target.value)} />
        </label>
        {deckSelect(d1, setD1, '2P 덱')}
      </div>
      <fieldset>
        <legend>선공</legend>
        {(
          [
            ['random', '무작위'],
            [0, '1P'],
            [1, '2P'],
          ] as const
        ).map(([v, l]) => (
          <label key={String(v)} className="radio">
            <input type="radio" name="first" checked={who === v} onChange={() => setWho(v)} />
            {l}
          </label>
        ))}
      </fieldset>
      <label className="radio">
        <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} />
        차례가 바뀔 때 화면 가리기 (상대 패를 못 보게)
      </label>
      <button
        type="button"
        className="btn primary big"
        disabled={busy || !d0 || !d1}
        onClick={() => {
          const a = state.decks.find((d) => d.id === d0)!;
          const b = state.decks.find((d) => d.id === d1)!;
          onStart({ decks: [a, b], names: [n0.trim() || '플레이어 1', n1.trim() || '플레이어 2'], first: who, hide });
        }}
      >
        {busy ? '엔진 불러오는 중…' : '대전 시작'}
      </button>
    </section>
  );
}

/** CPU 대전 준비: 내 덱과 CPU 덱, 선공 */
export function CpuSetup({ state, onStart, busy, myName }: { state: AppState; onStart: (s: LocalStart) => void; busy: boolean; myName: string }) {
  const valid = state.decks.filter((d) => validateDeck(d, CARDS_BY_ID, BANLIST).ok);
  const [mine, setMine] = useState(valid.find((d) => d.id === state.selectedDeckId)?.id ?? valid[0]?.id ?? '');
  const [cpuDeck, setCpuDeck] = useState('builtin');
  const [who, setWho] = useState<'random' | 'me' | 'cpu'>('random');

  if (valid.length === 0)
    return (
      <section className="lobby-local">
        <h2>CPU 대전</h2>
        <p className="bad-text">규칙에 맞는 덱이 없습니다. 덱 화면에서 먼저 덱을 완성하세요.</p>
      </section>
    );

  return (
    <section className="lobby-local" aria-labelledby="cpu-title">
      <h2 id="cpu-title">CPU 대전</h2>
      <p className="muted">컴퓨터가 상대합니다. 기본 상대는 Claude가 짠 확격보 덱으로, 스카이블루 · 확격보와 라우트로 BA까지 전개하고 상대 차례에는 무효로 방해합니다.</p>
      <div className="local-grid">
        <label className="field-row">
          <span>내 덱</span>
          <select value={mine} onChange={(e) => setMine(e.target.value)}>
            {valid.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-row">
          <span>CPU 덱</span>
          <select value={cpuDeck} onChange={(e) => setCpuDeck(e.target.value)}>
            <option value="builtin">{CPU_DECK.name} (기본)</option>
            {valid.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset>
        <legend>선공</legend>
        {(
          [
            ['random', '무작위'],
            ['me', '나'],
            ['cpu', 'CPU'],
          ] as const
        ).map(([v, l]) => (
          <label key={v} className="radio">
            <input type="radio" name="cpu-first" checked={who === v} onChange={() => setWho(v)} />
            {l}
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        className="btn primary big"
        disabled={busy || !mine}
        onClick={() => {
          const a = state.decks.find((d) => d.id === mine)!;
          const b = cpuDeck === 'builtin' ? CPU_DECK : state.decks.find((d) => d.id === cpuDeck)!;
          onStart({ decks: [a, b], names: [myName, 'Claude'], first: who === 'random' ? 'random' : who === 'me' ? 0 : 1, hide: false, cpu: 1 });
        }}
      >
        {busy ? '엔진 불러오는 중…' : '대전 시작'}
      </button>
    </section>
  );
}
