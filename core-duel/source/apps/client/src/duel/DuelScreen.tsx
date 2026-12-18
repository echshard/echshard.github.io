import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { LOC, PHASE, POS, type Answer, type CardRef, type CardView, type DuelEvent, type Prompt, type PromptCard, type Seat } from '@core-duel/engine/protocol';
import { type Card, frameKind } from '@core-duel/shared';
import { CARDS_BY_ID } from '../data';
import { CardDetail } from '../components/CardDetail';
import { LinkMarkers } from '../components/CardFrame';
import type { DuelController } from './controller';
import './duel.css';

const PHASE_LABEL: Record<number, string> = {
  [PHASE.DRAW]: '드로우',
  [PHASE.STANDBY]: '스탠바이',
  [PHASE.MAIN1]: '메인 1',
  [PHASE.BATTLE_START]: '배틀',
  [PHASE.BATTLE_STEP]: '배틀',
  [PHASE.DAMAGE]: '배틀',
  [PHASE.DAMAGE_CAL]: '배틀',
  [PHASE.BATTLE]: '배틀',
  [PHASE.MAIN2]: '메인 2',
  [PHASE.END]: '엔드',
};
const LOC_LABEL: Record<number, string> = {
  [LOC.DECK]: '덱',
  [LOC.HAND]: '패',
  [LOC.MZONE]: '몬스터 존',
  [LOC.SZONE]: '마법/함정 존',
  [LOC.GRAVE]: '묘지',
  [LOC.REMOVED]: '제외',
  [LOC.EXTRA]: '엑스트라 덱',
  [LOC.OVERLAY]: '엑시즈 소재',
  [LOC.FZONE]: '필드 존',
  [LOC.PZONE]: '펜듈럼 존',
};
const ACT_LABEL: Record<string, string> = {
  summon: '일반 소환',
  spsummon: '특수 소환',
  repos: '표시 형식 변경',
  mset: '세트',
  sset: '세트',
  activate: '발동',
  attack: '공격',
};

const isFaceDown = (pos: number) => (pos & (POS.FACEDOWN_ATTACK | POS.FACEDOWN_DEFENSE)) !== 0;
const isDefense = (pos: number) => (pos & (POS.FACEUP_DEFENSE | POS.FACEDOWN_DEFENSE)) !== 0;
const refKey = (r: CardRef) => `${r.c}:${r.l & LOC.OVERLAY ? 'o' : r.l === LOC.FZONE ? LOC.SZONE : r.l === LOC.PZONE ? LOC.SZONE : r.l}:${r.l === LOC.FZONE ? 5 : r.l === LOC.PZONE ? (r.s === 0 ? 0 : 4) : r.s}${r.o !== undefined ? `:${r.o}` : ''}`;
const cardOf = (code: number): Card | undefined => (code ? CARDS_BY_ID.get(code) : undefined);
const nameOf = (code: number) => cardOf(code)?.name ?? (code ? `카드 ${code}` : '뒷면 카드');

type MenuAction = { label: string; answer: Answer };

/** 필드/패의 카드 한 장 */
function Piece({ view, onClick, onHover, glow, small, selected, label }: { view: CardView | null; onClick?: () => void; onHover?: () => void; glow?: boolean; small?: boolean; selected?: boolean; label?: string }) {
  if (!view) return null;
  const card = cardOf(view.code);
  const down = !card || isFaceDown(view.pos);
  const kind = card ? frameKind(card) : 'effect';
  const pend = card?.types.includes('pendulum');
  const stars = view.link ? `LINK-${view.link}` : view.rank ? `☆${view.rank}` : view.level ? `★${view.level}` : '';
  return (
    <button
      type="button"
      className={`piece fk-${kind}${pend ? ' pend' : ''}${!card ? ' back' : down ? ' down' : ''}${isDefense(view.pos) ? ' def' : ''}${glow ? ' glow' : ''}${small ? ' small' : ''}${selected ? ' sel' : ''}`}
      onClick={onClick}
      onMouseEnter={onHover}
      onFocus={onHover}
      aria-label={card ? `${card.name}${down ? ' (뒷면)' : ''}` : '뒷면 카드'}
    >
      {card ? (
        <>
          <span className="pc-name">{card.name}</span>
          {stars && <span className="pc-star">{stars}</span>}
          {view.overlays?.length ? <span className="pc-ov">소재 {view.overlays.length}</span> : null}
          {view.scaleL !== undefined && <span className="pc-scale">{view.scaleL}</span>}
          {view.atk !== undefined && !isDefense(view.pos) || view.atk !== undefined && card.types.includes('link') ? (
            <span className={`pc-stat${view.baseAtk !== undefined && view.atk !== view.baseAtk ? (view.atk! > view.baseAtk ? ' up' : ' down') : ''}`}>{view.atk}</span>
          ) : view.def !== undefined ? (
            <span className={`pc-stat${view.baseDef !== undefined && view.def !== view.baseDef ? (view.def! > view.baseDef ? ' up' : ' down') : ''}`}>{view.def}</span>
          ) : null}
          {down && <span className="pc-downmark">뒷면</span>}
        </>
      ) : null}
      {label && <span className="pc-label">{label}</span>}
    </button>
  );
}

export function DuelScreen({ ctl, onExit }: { ctl: DuelController; onExit: () => void }) {
  const s = useSyncExternalStore(ctl.subscribe, ctl.get);
  const st = s.st;
  const [detail, setDetail] = useState<number | null>(null);
  const [menu, setMenu] = useState<{ key: string; actions: MenuAction[]; title: string } | null>(null);
  const [pile, setPile] = useState<{ seat: Seat; which: 'grave' | 'banished' | 'extra' } | null>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [zonePicks, setZonePicks] = useState<CardRef[]>([]);
  const [reveal, setReveal] = useState<Extract<DuelEvent, { t: 'reveal' }> | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const logRef = useRef<HTMLOListElement>(null);
  const prompt = st?.prompt ?? null;

  useEffect(() => {
    setPicks([]);
    setZonePicks([]);
    setMenu(null);
  }, [prompt?.id]);
  useEffect(() => {
    if (!st) return;
    for (const ev of st.events) {
      if (ev.t === 'reveal') setReveal(ev);
      if (ev.t === 'damage') {
        setFlash(`${ev.seat === s.seat ? '나' : '상대'} −${ev.amount}`);
        window.setTimeout(() => setFlash(null), 1200);
      }
    }
  }, [st, s.seat]);
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [st?.log.length]);
  useEffect(() => {
    if (!s.deadline) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [s.deadline]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(null);
        setPile(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const send = (a: Answer) => {
    if (!prompt) return;
    setMenu(null);
    ctl.respond(a, prompt.id);
  };

  // 메인/배틀 페이즈: 카드별 가능한 행동
  const actionsByKey = useMemo(() => {
    const m = new Map<string, MenuAction[]>();
    if (!prompt) return m;
    const add = (pc: PromptCard, a: MenuAction) => {
      const k = refKey(pc.ref);
      m.set(k, [...(m.get(k) ?? []), a]);
    };
    if (prompt.kind === 'idle')
      for (const a of prompt.actions) add(a.card, { label: a.act === 'activate' ? `발동: ${a.card.desc ?? '효과'}` : ACT_LABEL[a.act], answer: { kind: 'idle', i: a.i } });
    if (prompt.kind === 'battle')
      for (const a of prompt.actions) add(a.card, { label: a.act === 'attack' ? (a.direct ? '공격 (직접 공격 가능)' : '공격') : `발동: ${a.card.desc ?? '효과'}`, answer: { kind: 'battle', i: a.i } });
    return m;
  }, [prompt]);

  if (!st) return <div className="duel-loading">듀얼을 준비하는 중…</div>;

  const me = s.seat;
  const opp = (1 - me) as Seat;
  const v = st.view;
  const P = v.players;

  const zoneSelectable = (r: CardRef) => prompt?.kind === 'place' && prompt.zones.some((z) => refKey(z) === refKey(r));
  const zonePicked = (r: CardRef) => zonePicks.some((z) => refKey(z) === refKey(r));
  const clickZone = (r: CardRef) => {
    if (prompt?.kind !== 'place') return;
    const z = prompt.zones.find((x) => refKey(x) === refKey(r));
    if (!z) return;
    const next = zonePicked(r) ? zonePicks.filter((x) => refKey(x) !== refKey(r)) : [...zonePicks, z];
    if (next.length === prompt.count) send({ kind: 'place', zones: next });
    else setZonePicks(next);
  };

  const openCard = (ref: CardRef, code: number) => {
    if (code) setDetail(code);
    const acts = actionsByKey.get(refKey(ref));
    if (acts?.length) setMenu({ key: refKey(ref), actions: acts, title: nameOf(code) });
  };

  const zoneCell = (seat: Seat, l: number, sIdx: number, view: CardView | null, extraClass = '') => {
    const ref: CardRef = { c: seat, l, s: sIdx };
    const selectable = zoneSelectable(ref);
    const glow = actionsByKey.has(refKey(ref));
    const inChain = v.chain.some((c) => refKey(c.ref) === refKey(ref));
    return (
      <div
        key={`${seat}-${l}-${sIdx}`}
        className={`zone-cell ${extraClass}${selectable ? ' selectable' : ''}${zonePicked(ref) ? ' picked' : ''}${inChain ? ' chaining' : ''}`}
        onClick={selectable ? () => clickZone(ref) : undefined}
      >
        {view && <Piece view={view} glow={glow} onHover={() => view.code && setDetail(view.code)} onClick={() => openCard(ref, view.code)} />}
        {menu?.key === refKey(ref) && <ActionMenu menu={menu} onPick={(a) => send(a)} onClose={() => setMenu(null)} />}
      </div>
    );
  };

  /** 한 플레이어의 필드 줄. top=true면 상대(180도 회전 배치) */
  const side = (seat: Seat, top: boolean) => {
    const p = P[seat];
    const order = top ? [4, 3, 2, 1, 0] : [0, 1, 2, 3, 4];
    const pileBtn = (which: 'grave' | 'banished' | 'extra', label: string, count: number, topCode?: number) => {
      const has = [...actionsByKey.keys()].some((k) => k.startsWith(`${seat}:${which === 'grave' ? LOC.GRAVE : which === 'banished' ? LOC.REMOVED : LOC.EXTRA}:`));
      return (
        <button type="button" className={`pile${has ? ' glow' : ''}`} onClick={() => setPile({ seat, which })} onMouseEnter={() => topCode && setDetail(topCode)}>
          <span className="pile-label">{label}</span>
          <span className="pile-count">{count}</span>
        </button>
      );
    };
    const mRow = <div className="row mrow">{order.map((i) => zoneCell(seat, LOC.MZONE, i, p.mzone[i]))}</div>;
    const sRow = (
      <div className="row srow">
        {order.map((i) => zoneCell(seat, LOC.SZONE, i, p.szone[i], i === 0 || i === 4 ? 'pz' : ''))}
      </div>
    );
    return (
      <div className={`side ${top ? 'top' : 'bottom'}`}>
        <div className="side-left">
          {zoneCell(seat, LOC.SZONE, 5, p.szone[5], 'fz')}
          {pileBtn('extra', '엑스트라', p.extraCount)}
        </div>
        <div className="side-mid">{top ? [sRow, mRow] : [mRow, sRow]}</div>
        <div className="side-right">
          {pileBtn('grave', '묘지', p.grave.length, p.grave.at(-1)?.code)}
          {pileBtn('banished', '제외', p.banished.length)}
          <div className="pile deck" aria-label={`덱 ${p.deck}장`}>
            <span className="pile-label">덱</span>
            <span className="pile-count">{p.deck}</span>
          </div>
        </div>
      </div>
    );
  };

  // 엑스트라 몬스터 존: 물리적 왼쪽 = 나의 5 / 상대의 6
  const emz = (
    <div className="row emz">
      <div className="emz-gap" />
      {[0, 1].map((col) => {
        const mine = me === 0 ? (col === 0 ? 5 : 6) : col === 0 ? 5 : 6;
        const theirs = mine === 5 ? 6 : 5;
        const mv = P[me].mzone[mine];
        const ov = P[opp].mzone[theirs];
        if (ov) return zoneCell(opp, LOC.MZONE, theirs, ov, 'emz-cell');
        return zoneCell(me, LOC.MZONE, mine, mv, 'emz-cell');
      })}
      <div className="emz-gap" />
    </div>
  );

  const lpBar = (seat: Seat) => {
    const lp = P[seat].lp;
    return (
      <div className={`lp ${seat === me ? 'mine' : 'theirs'}`}>
        <span className="lp-name">{s.names[seat]}</span>
        <span className="lp-num">{lp}</span>
        <span className="lp-track" aria-hidden="true">
          <span style={{ width: `${Math.max(0, Math.min(100, (lp / 8000) * 100))}%` }} />
        </span>
      </div>
    );
  };

  const myTurn = v.turnPlayer === me;
  const remain = s.deadline ? Math.max(0, Math.ceil((s.deadline - now) / 1000)) : null;

  return (
    <div className="duel">
      <div className="duel-main">
        <div className="hand opp-hand" aria-label="상대 패">
          {P[opp].hand.map((c, i) => (
            <Piece key={i} view={c} small onHover={() => c.code && setDetail(c.code)} />
          ))}
        </div>
        {lpBar(opp)}
        <div className="field">
          {side(opp, true)}
          {emz}
          {side(me, false)}
          {v.chain.length > 0 && (
            <ol className="chain-stack" aria-label="체인">
              {v.chain.map((c, i) => (
                <li key={i} className={c.controller === me ? 'mine' : 'theirs'} onMouseEnter={() => setDetail(c.code)}>
                  <b>체인 {i + 1}</b> {nameOf(c.code)}
                  {c.desc && c.desc !== '효과' && <small>{c.desc}</small>}
                </li>
              ))}
            </ol>
          )}
          {flash && <div className="flash">{flash}</div>}
        </div>
        {lpBar(me)}
        <div className="duel-bar">
          <span className="turn">
            <span>{v.turn}턴</span>
            <span className={myTurn ? 'mine' : 'theirs'}>{myTurn ? '나의 턴' : '상대 턴'}</span>
            <span>{PHASE_LABEL[v.phase] ?? ''}</span>
          </span>
          {remain !== null && <span className={`timer${remain <= 10 ? ' low' : ''}`}>{remain}초</span>}
          <div className="bar-actions">
            {prompt?.kind === 'idle' && (
              <>
                <button type="button" className="btn" disabled={!prompt.canBattle} onClick={() => send({ kind: 'idle', phase: 'battle' })}>
                  배틀 페이즈
                </button>
                <button type="button" className="btn" disabled={!prompt.canEnd} onClick={() => send({ kind: 'idle', phase: 'end' })}>
                  턴 종료
                </button>
              </>
            )}
            {prompt?.kind === 'battle' && (
              <>
                <button type="button" className="btn" disabled={!prompt.canM2} onClick={() => send({ kind: 'battle', phase: 'main2' })}>
                  메인 페이즈 2
                </button>
                <button type="button" className="btn" disabled={!prompt.canEnd} onClick={() => send({ kind: 'battle', phase: 'end' })}>
                  턴 종료
                </button>
              </>
            )}
            <button
              type="button"
              className="btn danger"
              disabled={!!st.result}
              onClick={() => {
                if (window.confirm('항복하시겠습니까?')) ctl.surrender();
              }}
            >
              항복
            </button>
          </div>
        </div>
        <div className="hand my-hand" aria-label="내 패">
          {P[me].hand.map((c, i) => {
            const ref: CardRef = { c: me, l: LOC.HAND, s: i };
            return (
              <div key={i} className="hand-slot">
                <Piece view={c} glow={actionsByKey.has(refKey(ref))} onHover={() => c.code && setDetail(c.code)} onClick={() => openCard(ref, c.code)} />
                {menu?.key === refKey(ref) && <ActionMenu menu={menu} onPick={(a) => send(a)} onClose={() => setMenu(null)} up />}
              </div>
            );
          })}
        </div>
        <PromptStrip prompt={prompt} waiting={st.waitingFor !== null && !st.result} names={s.names} status={s.status ?? s.notice ?? null} />
      </div>

      <aside className="duel-side">
        <div className="duel-detail">
          <CardDetail card={detail ? (cardOf(detail) ?? null) : null} />
        </div>
        <ol className="duel-log" ref={logRef} aria-label="듀얼 로그">
          {st.log.map((l, i) => (
            <li key={i} className={`log-${l.kind ?? 'info'}`}>
              {l.text}
            </li>
          ))}
        </ol>
      </aside>

      {prompt && <PromptDialog prompt={prompt} picks={picks} setPicks={setPicks} send={send} onInspect={setDetail} />}

      {pile && (
        <PileViewer
          title={`${pile.seat === me ? '나의' : '상대의'} ${pile.which === 'grave' ? '묘지' : pile.which === 'banished' ? '제외' : '엑스트라 덱'}`}
          cards={P[pile.seat][pile.which]}
          loc={pile.which === 'grave' ? LOC.GRAVE : pile.which === 'banished' ? LOC.REMOVED : LOC.EXTRA}
          seat={pile.seat}
          actionsByKey={actionsByKey}
          onPick={(a) => {
            setPile(null);
            send(a);
          }}
          onInspect={setDetail}
          onClose={() => setPile(null)}
        />
      )}

      {reveal && (
        <div className="overlay" onClick={() => setReveal(null)}>
          <div className="reveal" role="dialog" aria-label={reveal.title}>
            <h2>{reveal.title}</h2>
            <div className="reveal-cards">
              {reveal.codes.map((c, i) => (
                <div key={i} className="reveal-card">
                  <Piece view={{ code: c, pos: POS.FACEUP_ATTACK }} />
                  <span>{nameOf(c)}</span>
                </div>
              ))}
            </div>
            <button type="button" className="btn primary" onClick={() => setReveal(null)}>
              확인
            </button>
          </div>
        </div>
      )}

      {s.cover && !st.result && (
        <div className="cover">
          <div>
            <h2>{s.names[s.cover.nextSeat]} 차례입니다</h2>
            <p>상대에게 화면이 보이지 않게 한 뒤 누르세요.</p>
            <button type="button" className="btn primary big" onClick={() => ctl.uncover()} autoFocus>
              {s.names[s.cover.nextSeat]} 화면 보기
            </button>
          </div>
        </div>
      )}

      {st.result && (
        <div className="cover result">
          <div>
            <h2>{st.result.winner === null ? '무승부' : st.result.winner === me && s.mode === 'online' ? '승리' : s.mode === 'online' ? '패배' : `${s.names[st.result.winner]} 승리`}</h2>
            <p>{st.result.text}</p>
            <button type="button" className="btn primary big" onClick={onExit}>
              로비로
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ActionMenu({ menu, onPick, onClose, up }: { menu: { title: string; actions: MenuAction[] }; onPick: (a: Answer) => void; onClose: () => void; up?: boolean }) {
  return (
    <div className={`action-menu${up ? ' up' : ''}`} role="menu" onClick={(e) => e.stopPropagation()}>
      <div className="am-title">{menu.title}</div>
      {menu.actions.map((a, i) => (
        <button key={i} type="button" role="menuitem" onClick={() => onPick(a.answer)}>
          {i + 1}. {a.label}
        </button>
      ))}
      <button type="button" className="am-close" onClick={onClose}>
        닫기
      </button>
    </div>
  );
}

function PromptStrip({ prompt, waiting, names, status }: { prompt: Prompt | null; waiting: boolean; names: [string, string]; status: string | null }) {
  let text = '';
  if (prompt?.kind === 'idle') text = '빛나는 카드를 눌러 행동을 고르세요. 끝나면 배틀 페이즈나 턴 종료를 누르세요.';
  else if (prompt?.kind === 'battle') text = '공격할 몬스터나 발동할 카드를 누르세요.';
  else if (prompt?.kind === 'place') text = prompt.hint ?? (prompt.disable ? '사용할 수 없게 할 존을 고르세요.' : '카드를 놓을 존을 고르세요.');
  else if (waiting) text = '상대가 고르는 중입니다…';
  if (prompt?.retry) text = '그 선택은 할 수 없습니다. 다시 고르세요. ' + text;
  void names;
  return (
    <div className={`prompt-strip${prompt?.retry ? ' warn' : ''}`} role="status" aria-live="polite">
      {status && <b>{status} </b>}
      {text}
    </div>
  );
}

function PromptDialog({ prompt, picks, setPicks, send, onInspect }: { prompt: Prompt; picks: number[]; setPicks: (p: number[]) => void; send: (a: Answer) => void; onInspect: (code: number) => void }) {
  const cardBtn = (pc: PromptCard, i: number, selected: boolean, onClick: () => void, extra?: string) => (
    <button key={i} type="button" className={`pick${selected ? ' on' : ''}`} onClick={onClick} onMouseEnter={() => pc.code && onInspect(pc.code)}>
      <Piece view={{ code: pc.code, pos: pc.pos && isFaceDown(pc.pos) && pc.code === 0 ? pc.pos : POS.FACEUP_ATTACK }} small />
      <span className="pick-name">{nameOf(pc.code)}</span>
      <span className="pick-loc">
        {pc.ref.c === prompt.player ? '내' : '상대'} {LOC_LABEL[pc.ref.l & ~LOC.OVERLAY] ?? LOC_LABEL[pc.ref.l] ?? ''}
        {extra ? ` · ${extra}` : ''}
      </span>
      {pc.desc && pc.desc !== '효과' && <span className="pick-desc">{pc.desc}</span>}
    </button>
  );
  const toggle = (i: number, max: number) => {
    if (picks.includes(i)) setPicks(picks.filter((x) => x !== i));
    else if (max === 1) setPicks([i]);
    else if (picks.length < max) setPicks([...picks, i]);
  };

  let body: React.ReactNode = null;
  let title = prompt.hint ?? '';
  switch (prompt.kind) {
    case 'idle':
    case 'battle':
    case 'place':
      return null;
    case 'chain':
      title = prompt.forced ? '처리할 효과를 고르세요' : '체인하시겠습니까?';
      body = (
        <>
          {prompt.options.length === 0 && <p className="muted">발동할 수 있는 카드가 없습니다.</p>}
          <div className="picks">{prompt.options.map((o, i) => cardBtn(o.card, i, false, () => send({ kind: 'chain', i: o.i })))}</div>
          {!prompt.forced && (
            <div className="dialog-actions">
              <button type="button" className="btn primary" onClick={() => send({ kind: 'chain', i: null })} autoFocus>
                체인하지 않음
              </button>
            </div>
          )}
        </>
      );
      break;
    case 'effectyn':
      title = `「${nameOf(prompt.card.code)}」`;
      body = (
        <>
          <p>{prompt.card.desc && prompt.card.desc !== '효과' ? `${prompt.card.desc} — 발동하시겠습니까?` : '이 효과를 발동하시겠습니까?'}</p>
          <div className="dialog-actions">
            <button type="button" className="btn" onClick={() => send({ kind: 'effectyn', yes: false })}>
              아니오
            </button>
            <button type="button" className="btn primary" onClick={() => send({ kind: 'effectyn', yes: true })} autoFocus>
              예
            </button>
          </div>
        </>
      );
      break;
    case 'yesno':
      title = prompt.desc;
      body = (
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={() => send({ kind: 'yesno', yes: false })}>
            아니오
          </button>
          <button type="button" className="btn primary" onClick={() => send({ kind: 'yesno', yes: true })} autoFocus>
            예
          </button>
        </div>
      );
      break;
    case 'option':
      title = prompt.hint ?? '하나를 고르세요';
      body = (
        <div className="options">
          {prompt.options.map((o) => (
            <button key={o.i} type="button" className="btn" onClick={() => send({ kind: 'option', i: o.i })}>
              {o.desc}
            </button>
          ))}
        </div>
      );
      break;
    case 'select': {
      const ok = picks.length >= prompt.min && picks.length <= prompt.max;
      title = `${prompt.hint ?? '카드를 고르세요'} (${prompt.min === prompt.max ? prompt.min : `${prompt.min}~${prompt.max}`}장)`;
      body = (
        <>
          <div className="picks">{prompt.cards.map((c, i) => cardBtn(c, i, picks.includes(i), () => toggle(i, prompt.max)))}</div>
          <div className="dialog-actions">
            {prompt.cancel && (
              <button type="button" className="btn" onClick={() => send({ kind: 'select', picks: null })}>
                취소
              </button>
            )}
            <button type="button" className="btn primary" disabled={!ok} onClick={() => send({ kind: 'select', picks })}>
              결정 ({picks.length})
            </button>
          </div>
        </>
      );
      break;
    }
    case 'unselect':
      title = `${prompt.hint ?? '카드를 고르세요'} (${prompt.min}~${prompt.max}장)`;
      body = (
        <>
          {prompt.unselect.length > 0 && (
            <>
              <p className="muted">고른 카드 (누르면 취소)</p>
              <div className="picks">{prompt.unselect.map((c, i) => cardBtn(c, i, true, () => send({ kind: 'unselect', i: prompt.select.length + i })))}</div>
            </>
          )}
          <div className="picks">{prompt.select.map((c, i) => cardBtn(c, i, false, () => send({ kind: 'unselect', i })))}</div>
          <div className="dialog-actions">
            {(prompt.canFinish || prompt.canCancel) && (
              <button type="button" className={prompt.canFinish ? 'btn primary' : 'btn'} onClick={() => send({ kind: 'unselect', i: null })}>
                {prompt.canFinish ? '결정' : '취소'}
              </button>
            )}
          </div>
        </>
      );
      break;
    case 'sum': {
      const total = picks.reduce((a, i) => a + (prompt.cards[i].value[0] ?? 0), 0) + prompt.must.reduce((a, c) => a + c.value[0], 0);
      title = `${prompt.hint ?? '카드를 고르세요'} (합계 ${prompt.atLeast ? `${prompt.target} 이상` : prompt.target})`;
      body = (
        <>
          <div className="picks">{prompt.cards.map((c, i) => cardBtn(c, i, picks.includes(i), () => toggle(i, 99), `값 ${c.value.join('/')}`))}</div>
          <div className="dialog-actions">
            <span className="muted">현재 합계 {total}</span>
            <button type="button" className="btn primary" onClick={() => send({ kind: 'sum', picks })}>
              결정
            </button>
          </div>
        </>
      );
      break;
    }
    case 'position': {
      const label: Record<number, string> = { 1: '앞면 공격 표시', 2: '뒷면 공격 표시', 4: '앞면 수비 표시', 8: '뒷면 수비 표시' };
      title = `「${nameOf(prompt.code)}」 표시 형식`;
      body = (
        <div className="options">
          {prompt.positions.map((p) => (
            <button key={p} type="button" className="btn" onClick={() => send({ kind: 'position', position: p })}>
              {label[p]}
            </button>
          ))}
        </div>
      );
      break;
    }
    case 'number':
      title = prompt.hint ?? '숫자를 고르세요';
      body = (
        <div className="options">
          {prompt.options.map((n, i) => (
            <button key={i} type="button" className="btn" onClick={() => send({ kind: 'number', i })}>
              {n}
            </button>
          ))}
        </div>
      );
      break;
  }
  return (
    <div className="dialog-wrap">
      <div className="dialog" role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {prompt.retry && <p className="error">그 선택은 할 수 없습니다. 다시 고르세요.</p>}
        {body}
      </div>
    </div>
  );
}

function PileViewer({
  title,
  cards,
  loc,
  seat,
  actionsByKey,
  onPick,
  onInspect,
  onClose,
}: {
  title: string;
  cards: CardView[];
  loc: number;
  seat: Seat;
  actionsByKey: Map<string, MenuAction[]>;
  onPick: (a: Answer) => void;
  onInspect: (code: number) => void;
  onClose: () => void;
}) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="pile-view" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>
          {title} <small>{cards.length}장</small>
        </h2>
        {cards.length === 0 && <p className="muted">카드가 없습니다.</p>}
        <div className="picks">
          {cards.map((c, i) => {
            const acts = actionsByKey.get(refKey({ c: seat, l: loc, s: i })) ?? [];
            return (
              <div key={i} className="pile-item">
                <Piece view={c} small glow={acts.length > 0} onHover={() => c.code && onInspect(c.code)} onClick={() => c.code && onInspect(c.code)} />
                <span className="pick-name">{nameOf(c.code)}</span>
                {acts.map((a, k) => (
                  <button key={k} type="button" className="btn tiny primary" onClick={() => onPick(a.answer)}>
                    {a.label}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}

export { LinkMarkers };
