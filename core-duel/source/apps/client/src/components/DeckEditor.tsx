import { useMemo, useState } from 'react';
import {
  type Card,
  type Deck,
  type DeckZone,
  type SortMode,
  DECK_RULES,
  DeckCodeError,
  canAdd,
  copyLimit,
  countCopies,
  decodeDeckCode,
  encodeDeckCode,
  sortIds,
  validateDeck,
  zoneFor,
} from '@core-duel/shared';
import { BANLIST, CARDS_BY_ID, KNOWN_IDS } from '../data';
import type { AppActions, AppState } from '../store';
import { CardDetail } from './CardDetail';
import { CardPool } from './CardPool';
import { MiniCard } from './CardFrame';
import { Modal } from './Modal';
import { DRAG_TYPE, type DragPayload } from './dnd';

interface Props {
  state: AppState;
  actions: AppActions;
  toast: (msg: string) => void;
}

type Dialog = null | 'export' | 'import' | 'delete' | 'rename';

export function DeckEditor({ state, actions, toast }: Props) {
  const [activeId, setActiveId] = useState<string | null>(state.selectedDeckId ?? state.decks[0]?.id ?? null);
  const deck: Deck | undefined = state.decks.find((d) => d.id === activeId) ?? state.decks[0];
  const [selected, setSelected] = useState<Card | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [nameDraft, setNameDraft] = useState('');
  const [dropZone, setDropZone] = useState<DeckZone | null>(null);

  const validation = useMemo(() => (deck ? validateDeck(deck, CARDS_BY_ID, BANLIST) : null), [deck]);
  const flagged = useMemo(() => new Set(validation?.issues.map((i) => i.cardId).filter((x): x is number => x != null)), [validation]);

  if (!deck || !validation) {
    return (
      <div className="editor-empty">
        <p>저장된 덱이 없습니다.</p>
        <button type="button" className="btn primary" onClick={() => setActiveId(actions.createDeck('새 덱'))}>
          새 덱 만들기
        </button>
      </div>
    );
  }

  const add = (card: Card, zone: DeckZone = zoneFor(card)) => {
    const reason = canAdd(deck, card, zone, BANLIST);
    if (reason) return toast(reason);
    actions.updateDeck(deck.id, zone === 'main' ? { main: [...deck.main, card.id] } : { extra: [...deck.extra, card.id] });
  };

  const removeAt = (zone: DeckZone, index: number) => {
    const arr = [...deck[zone]];
    arr.splice(index, 1);
    actions.updateDeck(deck.id, { [zone]: arr });
  };

  const sortDeck = (mode: SortMode) =>
    actions.updateDeck(deck.id, { main: sortIds(deck.main, CARDS_BY_ID, mode), extra: sortIds(deck.extra, CARDS_BY_ID, mode) });

  const onZoneDrop = (zone: DeckZone, raw: string) => {
    const p = JSON.parse(raw) as DragPayload;
    const card = CARDS_BY_ID.get(p.id);
    if (!card) return;
    if (p.from === 'pool') return add(card, zone);
    if (p.from === zone) return; // 같은 영역 안 이동은 순서만 바뀌므로 무시
    toast(zone === 'main' ? '엑스트라 덱 카드는 메인 덱에 넣을 수 없습니다.' : '메인 덱 카드는 엑스트라 덱에 넣을 수 없습니다.');
  };

  const zone = (z: DeckZone) => {
    const ids = deck[z];
    const count = ids.length;
    const bad = z === 'main' ? count < DECK_RULES.mainMin || count > DECK_RULES.mainMax : count > DECK_RULES.extraMax;
    const range = z === 'main' ? `${DECK_RULES.mainMin}~${DECK_RULES.mainMax}` : `0~${DECK_RULES.extraMax}`;
    return (
      <section
        className={`zone zone-${z}${dropZone === z ? ' over' : ''}`}
        aria-label={z === 'main' ? '메인 덱' : '엑스트라 덱'}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes(DRAG_TYPE)) {
            e.preventDefault();
            setDropZone(z);
          }
        }}
        onDragLeave={() => setDropZone(null)}
        onDrop={(e) => {
          setDropZone(null);
          const raw = e.dataTransfer.getData(DRAG_TYPE);
          if (raw) onZoneDrop(z, raw);
        }}
      >
        <header className="zone-head">
          <h2>{z === 'main' ? '메인 덱' : '엑스트라 덱'}</h2>
          <span className={bad ? 'zone-count bad' : 'zone-count'}>
            {count}장 <small>({range})</small>
          </span>
        </header>
        {count === 0 ? (
          <p className="zone-empty">{z === 'main' ? '카드 풀에서 카드를 끌어다 놓거나 +를 눌러 채우세요.' : '융합, 싱크로, 엑시즈, 링크 몬스터가 여기에 들어갑니다.'}</p>
        ) : (
          <ol className="tray-grid">
            {ids.map((id, i) => {
              const card = CARDS_BY_ID.get(id);
              return (
                <li
                  key={`${id}-${i}`}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ id, from: z, index: i } satisfies DragPayload));
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                >
                  <button
                    type="button"
                    className="tray-card"
                    title={`${card?.name ?? `알 수 없는 카드 ${id}`}\n클릭: 정보 보기 / 우클릭: 빼기`}
                    onClick={() => card && setSelected(card)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      removeAt(z, i);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Delete' || e.key === 'Backspace') removeAt(z, i);
                    }}
                  >
                    {card ? <MiniCard card={card} flagged={flagged.has(id)} /> : <div className="mini unknown">?</div>}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    );
  };

  const isLobbyDeck = state.selectedDeckId === deck.id;

  return (
    <div className="editor">
      <CardDetail card={selected} />

      <main className="deck-col">
        <div className="deck-bar">
          <label className="deck-select">
            <span className="sr-only">편집할 덱</span>
            <select value={deck.id} onChange={(e) => setActiveId(e.target.value)}>
              {state.decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <div className="deck-actions">
            <button type="button" className="btn" onClick={() => setActiveId(actions.createDeck('새 덱'))}>
              새 덱
            </button>
            <button type="button" className="btn" onClick={() => setActiveId(actions.duplicateDeck(deck.id) ?? deck.id)}>
              복제
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setNameDraft(deck.name);
                setDialog('rename');
              }}
            >
              이름 변경
            </button>
            <button type="button" className="btn danger" onClick={() => setDialog('delete')}>
              삭제
            </button>
          </div>
        </div>

        <div className="deck-bar sub">
          <div className="seg" role="group" aria-label="정렬">
            <span>정렬</span>
            <button type="button" onClick={() => sortDeck('kind')}>종류별</button>
            <button type="button" onClick={() => sortDeck('level')}>레벨별</button>
            <button type="button" onClick={() => sortDeck('name')}>이름순</button>
          </div>
          <div className="deck-actions">
            <button type="button" className="btn" onClick={() => setDialog('export')}>
              덱 코드 내보내기
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setImportText('');
                setImportError('');
                setDialog('import');
              }}
            >
              덱 코드 불러오기
            </button>
            <button type="button" className={isLobbyDeck ? 'btn on' : 'btn primary'} disabled={isLobbyDeck} onClick={() => actions.selectDeck(deck.id)}>
              {isLobbyDeck ? '대전에 쓰는 덱' : '대전에 쓸 덱으로 지정'}
            </button>
          </div>
        </div>

        <div className="tray">
          {zone('main')}
          {zone('extra')}
        </div>

        <div className={validation.ok ? 'verdict ok' : 'verdict bad'} role="status" aria-live="polite">
          {validation.ok ? (
            <p>규칙에 맞는 덱입니다. 대전에 쓸 수 있습니다.</p>
          ) : (
            <>
              <p>이대로는 대전에 쓸 수 없습니다. 아래 {validation.issues.length}가지를 고쳐 주세요.</p>
              <ul>
                {validation.issues.map((i, k) => (
                  <li key={k}>{i.message}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </main>

      <CardPool
        copiesOf={(id) => countCopies(deck, id)}
        limitOf={(id) => copyLimit(id, BANLIST)}
        selectedId={selected?.id ?? null}
        onSelect={setSelected}
        onAdd={(c) => add(c)}
        onDropFromDeck={(p) => {
          if ((p.from === 'main' || p.from === 'extra') && p.index != null) removeAt(p.from, p.index);
        }}
      />

      {dialog === 'export' && (
        <Modal title="덱 코드 내보내기" onClose={() => setDialog(null)}>
          <p className="muted">이 문자열을 친구에게 보내면 같은 덱을 불러올 수 있습니다.</p>
          <textarea className="code" readOnly value={encodeDeckCode(deck)} rows={4} onFocus={(e) => e.currentTarget.select()} />
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setDialog(null)}>
              닫기
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() =>
                navigator.clipboard
                  .writeText(encodeDeckCode(deck))
                  .then(() => toast('덱 코드를 복사했습니다.'))
                  .catch(() => toast('복사하지 못했습니다. 글자를 직접 선택해 복사하세요.'))
              }
            >
              복사
            </button>
          </div>
        </Modal>
      )}

      {dialog === 'import' && (
        <Modal title="덱 코드 불러오기" onClose={() => setDialog(null)}>
          <p className="muted">CD1.로 시작하는 덱 코드를 붙여 넣으세요. 새 덱으로 저장됩니다.</p>
          <textarea className="code" rows={4} value={importText} onChange={(e) => setImportText(e.target.value)} autoFocus />
          {importError && <p className="error">{importError}</p>}
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setDialog(null)}>
              취소
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={!importText.trim()}
              onClick={() => {
                try {
                  const d = decodeDeckCode(importText, KNOWN_IDS);
                  const id = actions.createDeck('불러온 덱', { main: d.main, extra: d.extra });
                  setActiveId(id);
                  setDialog(null);
                  toast(d.skipped.length ? `불러왔습니다. 없는 카드 ${d.skipped.length}종은 건너뛰었습니다.` : '덱을 불러왔습니다.');
                } catch (err) {
                  setImportError(err instanceof DeckCodeError ? err.message : '덱 코드를 읽지 못했습니다.');
                }
              }}
            >
              불러오기
            </button>
          </div>
        </Modal>
      )}

      {dialog === 'rename' && (
        <Modal title="덱 이름 변경" onClose={() => setDialog(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = nameDraft.trim();
              if (!n) return;
              actions.updateDeck(deck.id, { name: n.slice(0, 30) });
              setDialog(null);
            }}
          >
            <input className="text" value={nameDraft} maxLength={30} onChange={(e) => setNameDraft(e.target.value)} autoFocus aria-label="덱 이름" />
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setDialog(null)}>
                취소
              </button>
              <button type="submit" className="btn primary" disabled={!nameDraft.trim()}>
                저장
              </button>
            </div>
          </form>
        </Modal>
      )}

      {dialog === 'delete' && (
        <Modal title="덱 삭제" onClose={() => setDialog(null)}>
          <p>「{deck.name}」을(를) 삭제합니다. 되돌릴 수 없습니다.</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setDialog(null)}>
              취소
            </button>
            <button
              type="button"
              className="btn danger-solid"
              onClick={() => {
                actions.deleteDeck(deck.id);
                setActiveId(state.decks.find((d) => d.id !== deck.id)?.id ?? null);
                setDialog(null);
              }}
            >
              삭제
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
