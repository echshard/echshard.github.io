import { useCallback, useRef, useState } from "react";
import { useAppState } from "./store";
import { Lobby } from "./components/Lobby";
import { DeckEditor } from "./components/DeckEditor";
import type { LocalStart } from "./components/LocalSetup";
import type { DuelController } from "./duel/controller";
import { DuelScreen } from "./duel/DuelScreen";
import { OnlineProvider, useOnline } from "./online/OnlineContext";
import { PreDuelOverlay } from "./online/OnlinePanel";

type Screen = "lobby" | "editor" | "duel";

export function App() {
  return (
    <OnlineProvider>
      <Shell />
    </OnlineProvider>
  );
}

function Shell() {
  const { state, ...actions } = useAppState();
  const online = useOnline();
  const [screen, setScreen] = useState<Screen>("lobby");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [duel, setDuel] = useState<DuelController | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number>();

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const startLocal = async (s: LocalStart) => {
    const decks = s.deckIds.map((id) =>
      state.decks.find((d) => d.id === id)!,
    ) as [(typeof state.decks)[0], (typeof state.decks)[0]];
    setBusy(true);
    try {
      const { createLocalDuel } = await import("./duel/local");
      const firstSeat =
        s.first === "random" ? (Math.random() < 0.5 ? 0 : 1) : s.first;
      const ctl = await createLocalDuel({
        decks: [
          { main: decks[0].main, extra: decks[0].extra },
          { main: decks[1].main, extra: decks[1].extra },
        ],
        names: s.names,
        firstSeat,
        chainMode: state.settings.chainMode,
        hide: s.hide,
      });
      setDuel(ctl);
      setScreen("duel");
    } catch (e) {
      console.error(e);
      toast("듀얼 엔진을 불러오지 못했습니다. 새로고침 후 다시 시도하세요.");
    } finally {
      setBusy(false);
    }
  };

  const startOnline = (ctl: DuelController) => {
    setDuel(ctl);
    setScreen("duel");
  };

  const exitDuel = () => {
    duel?.dispose();
    setDuel(null);
    setScreen("lobby");
  };

  // 온라인 듀얼이 서버에서 시작되면 자동으로 듀얼 화면으로
  if (online.duel && duel !== online.duel) {
    window.setTimeout(() => startOnline(online.duel!), 0);
  }

  return (
    <div className="app">
      {screen !== "duel" && (
        <header className="topbar">
          <h1 className="logo">코어 듀얼</h1>
          {
            <nav aria-label="화면">
              <button
                type="button"
                className={screen === "lobby" ? "tab on" : "tab"}
                aria-current={screen === "lobby" ? "page" : undefined}
                onClick={() => setScreen("lobby")}
              >
                로비
              </button>
              <button
                type="button"
                className={screen === "editor" ? "tab on" : "tab"}
                aria-current={screen === "editor" ? "page" : undefined}
                onClick={() => setScreen("editor")}
              >
                덱 편집
              </button>
            </nav>
          }
          <span className="build-note">
            {online.user
              ? `${online.user.name} · 레이팅 ${online.user.rating}`
              : "로그인하지 않음: 덱은 이 브라우저에 저장됩니다"}
          </span>
        </header>
      )}
      {screen === "lobby" && (
        <Lobby
          state={state}
          actions={actions}
          goEdit={() => setScreen("editor")}
          toast={toast}
          onLocal={startLocal}
          localBusy={busy}
        />
      )}
      {screen === "editor" && (
        <DeckEditor state={state} actions={actions} toast={toast} />
      )}
      {screen === "duel" && duel && (
        <DuelScreen
          ctl={duel}
          onExit={exitDuel}
          anim={state.settings.animation}
          autoPlace={!!state.settings.autoPlace}
        />
      )}
      {screen !== "duel" && <PreDuelOverlay />}
      <div
        className={toastMsg ? "toast show" : "toast"}
        role="status"
        aria-live="polite"
      >
        {toastMsg}
      </div>
    </div>
  );
}
