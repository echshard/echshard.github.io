import { validateDeck } from '@core-duel/shared';
import { BANLIST, CARDS_BY_ID } from '../data';
import type { AppActions, AppState, ChainMode } from '../store';
import { LocalSetup, type LocalStart } from './LocalSetup';
import { OnlinePanel } from '../online/OnlinePanel';
import { useOnline } from '../online/OnlineContext';

interface Props {
  state: AppState;
  actions: AppActions;
  goEdit: () => void;
  toast: (msg: string) => void;
  onLocal: (s: LocalStart) => void;
  localBusy: boolean;
}

const CHAIN_LABEL: Record<ChainMode, string> = {
  auto: '자동 (묻지 않고 넘김)',
  'when-possible': '발동할 수 있을 때만 확인',
  always: '항상 확인',
};

export function Lobby({ state, actions, goEdit, onLocal, localBusy }: Props) {
  const online = useOnline();
  const deck = state.decks.find((d) => d.id === state.selectedDeckId) ?? null;
  const v = deck ? validateDeck(deck, CARDS_BY_ID, BANLIST) : null;
  const canPlay = !!v?.ok;

  return (
    <div className="lobby">
      <section className="lobby-deck" aria-labelledby="lobby-deck-title">
        <h2 id="lobby-deck-title">대전에 쓸 덱</h2>
        {state.decks.length > 0 ? (
          <label className="deck-select big">
            <span className="sr-only">대전에 쓸 덱</span>
            <select value={state.selectedDeckId ?? ''} onChange={(e) => actions.selectDeck(e.target.value)}>
              {state.decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>저장된 덱이 없습니다. 덱 편집에서 먼저 덱을 만드세요.</p>
        )}
        {deck && v && (
          <>
            <p className="lobby-counts">
              메인 <b>{v.counts.main}</b>장, 엑스트라 <b>{v.counts.extra}</b>장
            </p>
            {v.ok ? (
              <p className="ok-text">규칙에 맞는 덱입니다.</p>
            ) : (
              <div className="bad-text">
                <p>이 덱은 규칙에 맞지 않아 대전할 수 없습니다.</p>
                <ul>
                  {v.issues.slice(0, 3).map((i, k) => (
                    <li key={k}>{i.message}</li>
                  ))}
                  {v.issues.length > 3 && <li>외 {v.issues.length - 3}건</li>}
                </ul>
              </div>
            )}
          </>
        )}
        <button type="button" className="btn" onClick={goEdit}>
          덱 편집
        </button>
      </section>

      <OnlinePanel deck={deck} decks={state.decks} canPlay={canPlay} />

      <section className="lobby-settings" aria-labelledby="settings-title">
        <h2 id="settings-title">설정</h2>
        <fieldset>
          <legend>상대가 발동했을 때 체인 확인</legend>
          {(Object.keys(CHAIN_LABEL) as ChainMode[]).map((m) => (
            <label key={m} className="radio">
              <input type="radio" name="chain" checked={state.settings.chainMode === m} onChange={() => {
                  actions.updateSettings({ chainMode: m });
                  online.setChainMode(m);
                }} />
              {CHAIN_LABEL[m]}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>애니메이션</legend>
          {(['normal', 'fast', 'off'] as const).map((a) => (
            <label key={a} className="radio">
              <input type="radio" name="anim" checked={state.settings.animation === a} onChange={() => actions.updateSettings({ animation: a })} />
              {a === 'normal' ? '보통' : a === 'fast' ? '빠르게' : '끄기'}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>카드를 놓을 자리</legend>
          <label className="radio">
            <input type="radio" name="place" checked={!state.settings.autoPlace} onChange={() => actions.updateSettings({ autoPlace: false })} />
            직접 고르기
          </label>
          <label className="radio">
            <input type="radio" name="place" checked={!!state.settings.autoPlace} onChange={() => actions.updateSettings({ autoPlace: true })} />
            자동 (가운데부터)
          </label>
        </fieldset>
      </section>

      <LocalSetup state={state} onStart={onLocal} busy={localBusy} />
    </div>
  );
}
