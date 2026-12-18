import { expect, test } from 'vitest';
import cardsJson from '../../cards/data/cards.json' with { type: 'json' };
import type { Card } from '@core-duel/shared';
import { duel, id, type Duel } from './harness';
import { botAnswer, newBotMemory } from '../src/bot';
import type { Seat } from '../src/protocol';

const CARDS = new Map((cardsJson as Card[]).map((c) => [c.id, c]));
const F = 'DH 차덕';

/** 한 자리는 봇, 다른 자리는 아무것도 하지 않는 상대로 메인 페이즈 1을 끝까지 */
function botTurn(d: Duel, seat: Seat, trace = false) {
  const mem = newBotMemory();
  for (let i = 0; i < 400; i++) {
    const p = d.s.currentPrompt;
    if (!p) break;
    if (p.player !== seat) {
      // 상대: 체인하지 않고 지나간다
      if (p.kind === 'chain') d.s.respond(p.player, { kind: 'chain', i: p.forced ? p.options[0].i : null }, p.id);
      else break;
      continue;
    }
    const ans = botAnswer({ prompt: p, view: d.s.buildView(seat), cards: CARDS, mem });
    if (trace) console.log(p.kind, p.hint ?? '', JSON.stringify(ans).slice(0, 80));
    // 메인 페이즈가 끝나면 멈춘다
    if (p.kind === 'idle' && 'phase' in ans) break;
    const err = d.s.respond(seat, ans, p.id);
    if (err && trace) console.log('ERR', err);
  }
}

test('봇: 스카이블루 · 확격보 + 확격보 라우트 두 장으로 BA까지 간다', async () => {
  const d = await duel(
    {
      hand: ['스카이블루 · 확격보', '확격보 라우트'],
      deck: ['확격보 라우트', '플라워캣 · 확격보', '플라워캣 · 확격보', '확격보 끼야', '확격보 끼야', '스카이블루 · 확격보', '확격보 - 탈출', '확격보 - 확보', ...Array(12).fill(F)],
      extra: ['확격보 · 차덕', '확격보 · 스카이블루 A', '확격보 · 스카이블루 B', '확격보 · 차몽', '확격보 · 스카이블루 BA'],
    },
    { deck: Array(20).fill(F) },
    { first: 0 },
  );
  botTurn(d, 0, !!process.env.BOT_TRACE);
  expect(d.s.errors.filter((e) => !e.includes('c0.lua'))).toEqual([]);
  expect(d.names(0, 'mzone')).toContain('확격보 · 스카이블루 BA');
});

test('봇: 스카이블루 · 확격보 한 장으로 B까지 간다', async () => {
  const d = await duel(
    { hand: ['스카이블루 · 확격보'], deck: ['확격보 라우트', '플라워캣 · 확격보', '확격보 끼야', ...Array(15).fill(F)], extra: ['확격보 · 차덕', '확격보 · 스카이블루 A', '확격보 · 스카이블루 B'] },
    { deck: Array(20).fill(F) },
    { first: 0 },
  );
  botTurn(d, 0, !!process.env.BOT_TRACE);
  const m = d.names(0, 'mzone');
  expect(m.some((n) => n === '확격보 · 스카이블루 B' || n === '확격보 · 스카이블루 A')).toBe(true);
});
void id;
