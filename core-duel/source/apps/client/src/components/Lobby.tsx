import { validateDeck } from '@core-duel/shared';
import { BANLIST, CARDS_BY_ID } from '../data';
import type { AppActions, AppState, ChainMode } from '../store';

interface Props {
  state: AppState;
  actions: AppActions;
  goEdit: () => void;
  toast: (msg: string) => void;
}

const CHAIN_LABEL: Record<ChainMode, string> = {
  auto: '자동 (묻지 않고 넘김)',
  'when-possible': '발동할 수 있을 때만 확인',
  always: '항상 확인',
};

export function Lobby({ state, actions, goEdit, toast }: Props) {
  const deck = state.decks.find((d) => d.id === state.selectedDeckId) ?? null;
  const v = deck ? validateDeck(deck, CARDS_BY_ID, BANLIST) : null;
  const canPlay = !!v?.ok;
  const notYet = () => toast('온라인 대전은 개발 4단계에서 열립니다.');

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

      <section className="lobby-play" aria-label="대전">
        <button type="button" className="play-btn" disabled={!canPlay} onClick={notYet}>
          <span className="play-title">랭크 매치</span>
          <span className="play-sub">비슷한 레이팅의 상대와 바로 매칭</span>
        </button>
        <button type="button" className="play-btn" disabled={!canPlay} onClick={notYet}>
          <span className="play-title">프라이빗 룸</span>
          <span className="play-sub">6자리 코드로 친구와 대전</span>
        </button>
        {!canPlay && <p className="muted">대전 버튼은 규칙에 맞는 덱을 고르면 켜집니다.</p>}
      </section>

      <section className="lobby-settings" aria-labelledby="settings-title">
        <h2 id="settings-title">설정</h2>
        <fieldset>
          <legend>상대가 발동했을 때 체인 확인</legend>
          {(Object.keys(CHAIN_LABEL) as ChainMode[]).map((m) => (
            <label key={m} className="radio">
              <input type="radio" name="chain" checked={state.settings.chainMode === m} onChange={() => actions.updateSettings({ chainMode: m })} />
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
      </section>
    </div>
  );
}
