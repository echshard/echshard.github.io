import { describe, expect, it } from 'vitest';
import { duel, type Duel } from './harness';

/** 상대 턴을 그냥 넘긴다 */
function passTurn(d: Duel) {
  for (let i = 0; i < 20; i++) {
    const p = d.s.currentPrompt;
    if (!p) return;
    if (p.kind === 'idle' && p.player === 0 && d.view(0).turnPlayer === 0) return;
    if (p.kind === 'idle') d.phase('end');
    else d.auto();
  }
}

describe('기본 규칙', () => {
  it('전투로 LP가 0이 되면 LP 승리로 나온다 (덱 아웃이 아님)', async () => {
    const d = await duel({ mzone: ['레밍턴 · DH'] }, { lp: 100 }, { first: 1 });
    passTurn(d);
    d.phase('battle');
    d.attack('레밍턴 · DH');
    for (let i = 0; i < 10 && !d.s.ended; i++) d.auto();
    expect(d.s.duelResult?.reason).toBe('lp');
    expect(d.s.duelResult?.winner).toBe(0);
    expect(d.s.duelResult?.text).not.toContain('덱이 없어');
  });

  it('드로우할 덱이 없으면 덱 아웃 패배', async () => {
    const d = await duel({ deck: [] }, {}, { first: 1 });
    for (let i = 0; i < 20 && !d.s.ended; i++) {
      const p = d.s.currentPrompt;
      if (p?.kind === 'idle') d.phase('end');
      else d.auto();
    }
    expect(d.s.duelResult?.reason).toBe('deckout');
    expect(d.s.duelResult?.winner).toBe(1);
  });

  it('마법·함정 존 세트 카드는 가로(수비 표시)로 보내지 않는다', async () => {
    const d = await duel({ hand: ['확격보 - 격리'] });
    d.idle('sset', '확격보 - 격리');
    d.auto();
    const mine = d.view(0).players[0].szone.find((c) => c);
    const theirs = d.view(1).players[0].szone.find((c) => c);
    expect(mine && mine.pos & (4 | 8)).toBe(0);
    expect(theirs?.code).toBe(0);
    expect(theirs && theirs.pos & (4 | 8)).toBe(0);
  });
});
