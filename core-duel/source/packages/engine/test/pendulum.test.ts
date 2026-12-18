import { expect, test } from 'vitest';
import { duel } from './harness';

test('펜듈럼 존 카드로 한 특수 소환은 펜듈럼 소환 이벤트로 나온다', async () => {
  const d = await duel(
    { deck: Array(20).fill('DH 차덕'), hand: ['확격보 끼야', '확격보 라우트', '스카이블루 · 확격보', '플라워캣 · 확격보'] },
    { deck: Array(20).fill('DH 차덕') },
    { first: 0 },
  );
  // 실제 플레이처럼 패에서 펜듈럼 존에 발동
  d.idle('activate', '스카이블루 · 확격보', '펜듈럼 존');
  d.passChains();
  d.idle('activate', '플라워캣 · 확격보', '펜듈럼 존');
  d.passChains();
  const p = d.prompt;
  if (p.kind !== 'idle') throw new Error('idle 아님');
  const pend = p.actions.find((a) => a.act === 'spsummon' && a.card.ref.l & (8 | 512));
  expect(pend, '펜듈럼 소환 선택지').toBeTruthy();
  (d as unknown as { send(a: unknown): void }).send({ kind: 'idle', i: pend!.i });
  d.select(['확격보 끼야', '확격보 라우트']);
  d.auto();
  const log = d.log(0).join('\n');
  expect(log).toContain('「확격보 끼야」 펜듈럼 소환');
  expect(log).toContain('「확격보 라우트」 펜듈럼 소환');
  const ev = d.s.stateFor(0, { keepEvents: true }).events.filter((e) => e.t === 'summon' && e.how === 'pendulum');
  expect(ev.map((e) => (e as { code: number }).code).sort()).toEqual([100303, 100304]);
  const names = d.names(0, 'mzone');
  expect(names).toEqual(expect.arrayContaining(['확격보 끼야', '확격보 라우트']));
});
