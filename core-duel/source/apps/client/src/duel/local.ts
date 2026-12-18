// 한 화면 2인 대전: 듀얼 엔진(WASM)을 브라우저에서 직접 돌린다
import { DuelSession, loadCore, type ChainMode, type DeckList, type OcgCoreSync, type Seat } from '@core-duel/engine';
import type { Answer } from '@core-duel/engine/protocol';
import wasmUrl from 'ocgcore-wasm/lib/ocgcore.sync.wasm?url';
import { CARDS } from '../data';
import type { ControllerState, DuelController } from './controller';

const lib = import.meta.glob('../../../../packages/engine/lua/lib/*.lua', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const cardLua = import.meta.glob('../../../../packages/cards/lua/*.lua', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const scripts = new Map<string, string>();
for (const [path, src] of Object.entries({ ...lib, ...cardLua })) scripts.set(path.split('/').pop()!, src);

let corePromise: Promise<OcgCoreSync> | null = null;
function getCore(): Promise<OcgCoreSync> {
  corePromise ??= fetch(wasmUrl)
    .then((r) => {
      if (!r.ok) throw new Error('엔진 파일을 받지 못했습니다');
      return r.arrayBuffer();
    })
    .then((wasmBinary) => loadCore({ wasmBinary }));
  return corePromise;
}

export interface LocalOptions {
  decks: [DeckList, DeckList];
  names: [string, string];
  firstSeat: Seat;
  chainMode: ChainMode;
  /** 차례가 바뀔 때 화면 가리기 */
  hide: boolean;
}

export async function createLocalDuel(opts: LocalOptions): Promise<DuelController> {
  const core = await getCore();
  const session = new DuelSession({
    core,
    cards: CARDS,
    readScript: (name) => scripts.get(name.split('/').pop()!) ?? null,
    decks: opts.decks,
    // 개발용: localStorage 'core-duel.debugSetup'에 시작 필드(SeatSetup 2개)를 넣으면 그 상태로 시작
    setup: debugSetup(),
    firstSeat: opts.firstSeat,
    names: opts.names,
    onScriptError: (t) => console.warn('[script]', t),
  });
  session.setChainMode(0, opts.chainMode);
  session.setChainMode(1, opts.chainMode);
  session.start();

  const listeners = new Set<() => void>();
  let seat: Seat = session.currentPrompt?.player ?? opts.firstSeat;
  let cover: ControllerState['cover'] = opts.hide ? { nextSeat: seat } : null;
  let error: string | null = null;
  let state: ControllerState;

  const rebuild = () => {
    state = { mode: 'local', seat, names: opts.names, st: session.stateFor(seat), cover, error };
    listeners.forEach((f) => f());
  };
  rebuild();

  const afterChange = () => {
    const next = session.currentPrompt?.player;
    if (next !== undefined && next !== seat) {
      if (opts.hide) cover = { nextSeat: next };
      else seat = next;
    }
    rebuild();
  };

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    respond(answer: Answer, promptId: number) {
      error = session.respond(seat, answer, promptId);
      afterChange();
    },
    surrender() {
      session.surrender(seat);
      rebuild();
    },
    uncover() {
      if (cover) seat = cover.nextSeat;
      cover = null;
      rebuild();
    },
    dispose() {
      session.destroy();
      listeners.clear();
    },
  };
}

function debugSetup() {
  try {
    const raw = localStorage.getItem('core-duel.debugSetup');
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}
