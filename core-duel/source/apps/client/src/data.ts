import cardsJson from '@core-duel/cards/cards.json';
import banlistJson from '../../../config/banlist.json';
import { type Banlist, type Card, compareCards, copyLimit, isExtraDeckCard } from '@core-duel/shared';

export const CARDS: Card[] = (cardsJson as Card[]).slice().sort(compareCards('kind'));
export const CARDS_BY_ID: ReadonlyMap<number, Card> = new Map(CARDS.map((c) => [c.id, c]));
export const KNOWN_IDS: ReadonlySet<number> = new Set(CARDS.map((c) => c.id));
export const BANLIST: Banlist = banlistJson as Banlist;
export const THEMES = ['BS', 'DH', '확격보', '공용'] as const;

/** 처음 실행할 때 넣어 두는 샘플 덱 (메인 40, 엑스트라 11) */
export function sampleDeck(): { main: number[]; extra: number[] } {
  const main: number[] = [];
  for (const c of CARDS.filter((x) => !isExtraDeckCard(x))) {
    for (let i = 0; i < Math.min(c.types.includes('monster') ? 2 : 1, copyLimit(c.id, BANLIST)) && main.length < 40; i++) main.push(c.id);
  }
  for (const c of CARDS.filter((x) => !isExtraDeckCard(x))) {
    if (main.length >= 40) break;
    if (main.filter((id) => id === c.id).length < copyLimit(c.id, BANLIST)) main.push(c.id);
  }
  return { main, extra: CARDS.filter(isExtraDeckCard).map((c) => c.id) };
}

const idOf = (name: string) => {
  const c = CARDS.find((x) => x.name === name);
  if (!c) throw new Error(`카드 없음: ${name}`);
  return c.id;
};
const many = (name: string, n: number) => Array<number>(n).fill(idOf(name));

/** CPU가 쓰는 덱: 스카이블루 · 확격보 + 확격보 라우트로 BA까지 가는 확격보 */
export const CPU_DECK = {
  name: 'Claude 확격보',
  main: [
    ...many('스카이블루 · 확격보', 2),
    ...many('확격보 라우트', 3),
    ...many('플라워캣 · 확격보', 3),
    ...many('확격보 끼야', 3),
    ...many('확격보 - 탈출', 2),
    ...many('확격보 - 확보', 3),
    ...many('확격보 - 격리', 3),
    ...many('확격보 - 보호', 3),
    ...many('확보하고, 격리하고, 보호하라!', 1),
    ...many('확격보 연구소', 3),
    ...many('스카이블루', 2),
    ...many('라우트', 2),
  ],
  extra: [
    ...many('확격보 · 차덕', 2),
    ...many('확격보 · 스카이블루 A', 2),
    ...many('확격보 · 스카이블루 B', 2),
    ...many('확격보 · 차몽', 1),
    ...many('확격보 · 스카이블루 BA', 1),
  ],
};
