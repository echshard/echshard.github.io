import { useCallback, useRef, useState } from 'react';
import { useAppState } from './store';
import { Lobby } from './components/Lobby';
import { DeckEditor } from './components/DeckEditor';

type Screen = 'lobby' | 'editor';

export function App() {
  const { state, ...actions } = useAppState();
  const [screen, setScreen] = useState<Screen>('lobby');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const timer = useRef<number>();

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="logo">코어 듀얼</h1>
        <nav aria-label="화면">
          <button type="button" className={screen === 'lobby' ? 'tab on' : 'tab'} aria-current={screen === 'lobby' ? 'page' : undefined} onClick={() => setScreen('lobby')}>
            로비
          </button>
          <button type="button" className={screen === 'editor' ? 'tab on' : 'tab'} aria-current={screen === 'editor' ? 'page' : undefined} onClick={() => setScreen('editor')}>
            덱 편집
          </button>
        </nav>
        <span className="build-note">1단계 미리보기: 덱은 이 브라우저에 저장됩니다</span>
      </header>
      {screen === 'lobby' ? (
        <Lobby state={state} actions={actions} goEdit={() => setScreen('editor')} toast={toast} />
      ) : (
        <DeckEditor state={state} actions={actions} toast={toast} />
      )}
      <div className={toastMsg ? 'toast show' : 'toast'} role="status" aria-live="polite">
        {toastMsg}
      </div>
    </div>
  );
}
