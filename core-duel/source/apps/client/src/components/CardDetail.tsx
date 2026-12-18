import type { Card } from '@core-duel/shared';
import { CardFrame } from './CardFrame';

function TextBlock({ title, text }: { title?: string; text: string }) {
  return (
    <section className="detail-text">
      {title && <h3>{title}</h3>}
      <p>{text}</p>
    </section>
  );
}

export function CardDetail({ card }: { card: Card | null }) {
  if (!card)
    return (
      <div className="detail empty">
        <p>카드를 누르면 여기에서 카드 틀과 효과 텍스트를 볼 수 있습니다.</p>
      </div>
    );
  const t = card.texts;
  return (
    <div className="detail">
      <CardFrame card={card} />
      <div className="detail-body">
        {card.treatedAsNote && <p className="treated">{card.treatedAsNote}</p>}
        {card.materials && <TextBlock title={card.materials.includes('소재') ? undefined : '소재'} text={card.materials} />}
        {t.pendulum && <TextBlock title="펜듈럼 효과" text={t.pendulum} />}
        {t.monster && <TextBlock title={t.pendulum ? '몬스터 효과' : undefined} text={t.monster} />}
        {t.effect && <TextBlock text={t.effect} />}
      </div>
    </div>
  );
}
