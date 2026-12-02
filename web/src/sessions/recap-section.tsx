// The recap section (#958), on a session's page and under a saved entry: the
// same lines as the phone's SessionRecapCard, from recap-format.ts.
import type { SessionRecap } from '@shotledger/shared/src/session-entry/recap';
import { useTranslation } from 'react-i18next';

import { recapText, type RecapLine } from '../../../app/src/features/session/recap-format';
import { showDate } from '../dates';

function Row({ line }: { line: RecapLine }) {
  return (
    <div className="recap-row">
      <div>
        <div>{line.label}</div>
        <div className="muted">{line.detail}</div>
      </div>
      <div className="recap-figures">
        <div className="recap-value">{line.value}</div>
        <div className="muted">{line.difference}</div>
      </div>
    </div>
  );
}

export function RecapSection({ recap }: { recap: SessionRecap }) {
  const { t } = useTranslation();
  const text = recapText(t, recap, showDate);
  return (
    <section className="card recap" aria-label={text.title}>
      <h2>{text.title}</h2>
      <Row line={text.recent} />
      <Row line={text.record} />
      <p className="muted recap-basis">{text.basis}</p>
    </section>
  );
}
