import cardsJson from '@core-duel/cards/cards.json';
import banlistJson from '../../../config/banlist.json';
import { type Banlist, type Card, compareCards, isExtraDeckCard } from '@core-duel/shared';

export const CARDS: Card[] = (cardsJson as Card[]).slice().sort(compareCards('kind'));
export const CARDS_BY_ID: ReadonlyMap<number, Card> = new Map(CARDS.map((c) => [c.id, c]));
export const KNOWN_IDS: ReadonlySet<number> = new Set(CARDS.map((c) => c.id));
export const BANLIST: Banlist = banlistJson as Banlist;
export const THEMES = ['BS', 'DH', '확격보'] as const;

/** 처음 실행할 때 넣어 두는 샘플 덱 (메인 40, 엑스트라 11) */
export function sampleDeck(): { main: number[]; extra: number[] } {
  const main: number[] = [];
  for (const c of CARDS.filter((x) => !isExtraDeckCard(x))) {
    for (let i = 0; i < (c.types.includes('monster') ? 2 : 1) && main.length < 40; i++) main.push(c.id);
  }
  for (const c of CARDS.filter((x) => !isExtraDeckCard(x))) {
    if (main.length >= 40) break;
    if (main.filter((id) => id === c.id).length < 3) main.push(c.id);
  }
  return { main, extra: CARDS.filter(isExtraDeckCard).map((c) => c.id) };
}
