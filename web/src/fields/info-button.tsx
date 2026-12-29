// The web's [i], mirroring the phone's InfoButton (app/src/components/
// info-button.tsx): the same explanation, in a native popover that Escape and a
// click outside close.
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { toParagraphs } from '../../../app/src/components/info-sheet-body';
import { InfoIcon } from '../shell/icons';

export function InfoButton({ title, body }: { title: string; body: string }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <>
      <button
        type="button"
        className="info-button"
        popoverTarget={id}
        aria-label={t('common.infoAbout', { subject: title })}
      >
        <InfoIcon />
      </button>
      <div id={id} popover="auto" className="info-popover">
        <h2>{title}</h2>
        {toParagraphs(body).map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <button type="button" className="text" popoverTarget={id} popoverTargetAction="hide">
          {t('common.close')}
        </button>
      </div>
    </>
  );
}
