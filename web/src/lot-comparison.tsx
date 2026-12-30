// Compare Lots on the web (#969), card for card as the phone's screen
// (app/src/app/ammo/compare.tsx). Both render lot-comparison-view.ts.
import { MIN_COMPARABLE_SHOTS } from '@shotledger/shared/src/ammo/lot-comparison';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { headToHeadText, lotMetrics } from '../../app/src/features/ammo/lot-comparison-view';
import { lotComparison } from './lot-comparison-inputs';
import type { PulledTables } from './pull';
import { PageTitle } from './shell/shell';

export function LotComparison({ tables }: { tables: PulledTables }) {
  const { t } = useTranslation();
  const data = useMemo(() => lotComparison(tables), [tables]);

  return (
    <div className="lot-compare">
      <PageTitle title={t('ammo.compareTitle')} />
      <a className="back" href="#statistics">
        ← {t('stats.title')}
      </a>

      {!data.hasAnyData ? (
        <section className="card">
          <h2>{t('ammo.compareEmptyTitle')}</h2>
          <p className="muted">{t('ammo.compareEmptyBody')}</p>
        </section>
      ) : (
        <>
          <p className="muted">{t('ammo.compareIntro')}</p>

          {data.headToHead && (
            <section className="card">
              <h2>{t('ammo.compareHeadTitle')}</h2>
              <p data-testid="ammo-compare-head-to-head">{headToHeadText(t, data.headToHead)}</p>
            </section>
          )}

          {data.rows.map((row, index) => (
            <section
              key={row.ammoLotId}
              className="card"
              data-testid={`ammo-compare-${row.ammoLotId}`}
            >
              <h2>
                {`${index + 1}. ${row.label}`}
                {row.sampleBand !== 'usable' && (
                  <span className="badge">{t('ammo.compareThinChip')}</span>
                )}
              </h2>
              <dl>
                {lotMetrics(t, row).map((metric) => (
                  <div key={metric.label}>
                    <dt className="muted">{metric.label}</dt>
                    <dd>{metric.value}</dd>
                  </div>
                ))}
              </dl>
              {row.sampleBand !== 'usable' && (
                <p className="muted">
                  {t('ammo.compareThinHint', { count: MIN_COMPARABLE_SHOTS })}
                </p>
              )}
            </section>
          ))}

          <section className="card">
            <h2>{t('ammo.compareCaveatsTitle')}</h2>
            {data.isImbalanced && (
              <p className="muted" data-testid="ammo-compare-imbalance">
                {t('ammo.compareImbalance', {
                  ratio: (data.sampleImbalance as number).toFixed(1),
                })}
              </p>
            )}
            <p className="muted">{t('ammo.compareCaveats')}</p>
          </section>
        </>
      )}
    </div>
  );
}
