// Edit Session: one session's fields and main-section series, saved with one
// push (docs/specs/web-session-edit-spec.md §3.2). The form logic is in
// model.ts, what a Save does in save.ts; this file only renders and wires keys.
import {
  categoryKey,
  eventsForDiscipline,
  findEvent,
  formatShooterClass,
  getDiscipline,
  seriesSlots,
  shooterClassesForDiscipline,
  weaponGroupsForDiscipline,
} from '@shotledger/shared/src/disciplines';
import { tenthsToScore } from '@shotledger/shared/src/scoring/totals';
import { readAccountSettings } from '@shotledger/shared/src/sync-client/account-settings';
import { TEXT_LIMITS } from '@shotledger/shared/src/sync';
import type { TFunction } from 'i18next';
import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { uuidv7 } from 'uuidv7';

import { COMPETITION_LEVELS, weaponGroupName } from '../../../app/src/features/session/labels';
import { currentUserId, loadTables, pushRows } from '../api';
import { faltSendsTheSame, type FaltForm } from '../entry/falt-model';
import { FaltStations } from '../entry/falt-stations';
import { rowSummary } from '../entry/model';
import { useOnline } from '../entry/entry';
import { lotCaliber, lotChoices } from '../fields/ammo-lots';
import { ChoiceField } from '../fields/choice';
import { DateField, TimeField } from '../fields/date-time-fields';
import type { PulledTables } from '../pull';
import type { ReauthOutcome } from '../reauth';
import { PhotoBadge, PhotoPanel } from '../sessions/photos';
import { SignInAgain } from '../sign-in-again';
import { pickableFirearms } from '../firearms/active';
import { errorMessage, statusMessages, type Message } from './messages';
import {
  addRow,
  canMarkSighter,
  toggleOpen,
  editContext,
  openForm,
  removeStation,
  setRow,
  stationPositions,
  toDraft,
  type EditForm,
  type EditRow,
  type OpenedForm,
} from './model';
import { saveDeps, type EditIo } from './request';
import { sessionName } from '../session-name';
import {
  afterEdit,
  destination,
  editBlocked,
  IDLE,
  run,
  submitRequest,
  type EditState,
} from './save';

type Rows = Map<string, Record<string, unknown>>;

export const firearmLabel = (row: Record<string, unknown>) =>
  `${String(row.make)} ${String(row.model)}`;

/** The live rows of a table as picker options, plus the stored value if it is gone. */
function options(
  rows: Rows,
  label: (row: Record<string, unknown>) => string,
  stored: string | null,
) {
  const live = [...rows.values()]
    .filter((row) => row.deleted_at === null || row.deleted_at === undefined)
    .map((row) => ({ id: String(row.id), label: label(row) }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return stored !== null && !live.some((o) => o.id === stored)
    ? [...live, { id: stored, label: '–' }]
    : live;
}

/** The I/O a Save or Delete runs with, from the live page. */

/** The "None" choice's value; never an id. */
const NONE = '';

export function webIo(refresh: () => Promise<boolean>): EditIo {
  return {
    currentUserId,
    loadTables,
    push: pushRows,
    refresh,
    newId: uuidv7,
    newChangeId: () => crypto.randomUUID(),
    now: () => new Date().toISOString(),
  };
}

/** A message in the reader's language; `rowLabel` and `stationLabel` name a 1-based form row. */
export function messageText(
  t: TFunction,
  language: string,
  message: Message,
  rowLabel: (row: number) => string = String,
  stationLabel: (row: number) => string = String,
): string {
  return t(message.key, {
    ...message.params,
    ...(message.fieldKey ? { field: t(message.fieldKey) } : {}),
    ...(message.firearms
      ? { firearms: new Intl.ListFormat(language).format(message.firearms) }
      : {}),
    ...(message.row !== undefined ? { row: rowLabel(message.row) } : {}),
    ...(message.station !== undefined ? { row: stationLabel(message.station) } : {}),
  });
}

export interface Done {
  /** Where to go, and what to say there. */
  hash: string;
  lines: string[];
}

export function SessionEdit({
  tables,
  sessionId,
  refresh,
  onReauthenticated,
  onDone,
}: {
  tables: PulledTables;
  sessionId: string;
  refresh: () => Promise<boolean>;
  /** App reloads the logbook when another account signed in (#669 R22). */
  onReauthenticated: (userId: string) => ReauthOutcome;
  onDone: (done: Done) => void;
}) {
  const { t, i18n } = useTranslation();
  const online = useOnline();
  const [opened, setOpened] = useState<OpenedForm | null>(() =>
    openForm(editContext(tables), sessionId),
  );
  const [form, setForm] = useState<EditForm | null>(() => opened?.initial ?? null);
  const [state, setState] = useState<EditState>(IDLE);
  const [openPhotos, setOpenPhotos] = useState<ReadonlySet<string>>(new Set());
  const togglePhoto = (id: string) => setOpenPhotos((was) => toggleOpen(was, id));
  const session = opened?.opened.session;
  const disciplineId = String(session?.discipline_id ?? '');
  const discipline = getDiscipline(disciplineId);

  const firearms = useMemo(() => {
    const stored = opened?.initial.firearmId ?? null;
    return options(pickableFirearms(tables.firearms, stored), firearmLabel, stored);
  }, [tables, opened]);
  const ammoLots = useMemo(
    () =>
      options(tables.ammo_lots, (row) => String(row.label), opened?.initial.ammoLotId ?? null).map(
        (lot) => ({ ...lot, caliber: lotCaliber(tables.ammo_lots.get(lot.id) ?? {}) }),
      ),
    [tables, opened],
  );
  const [showAllLots, setShowAllLots] = useState(false);
  // As the phone's Edit Session (#801): a hidden area's field stays for a lot already set.
  const { showAmmoLots } = useMemo(() => readAccountSettings(tables.settings), [tables]);

  if (opened === null || form === null || session === undefined) {
    return (
      <div className="session-detail">
        <a className="back" href="#sessions">
          ← {t('web.sessions.back')}
        </a>
        <p className="muted">{t('web.sessions.notFound')}</p>
      </div>
    );
  }

  const isCompetition = session.type === 'competition';
  const working = state.status.kind === 'working';
  const blocked = editBlocked(online, state);
  const edit = (next: EditForm) => {
    setForm(next);
    setState(afterEdit);
  };
  // Only blank stations appended: the same request, so a held one stays (#669 R21, U13).
  const editFalt = (next: FaltForm) => {
    const same = form.falt !== null && faltSendsTheSame(form.falt, next);
    setForm({ ...form, falt: next });
    setState((was) => (same ? was : afterEdit(was)));
  };
  const set = <K extends keyof EditForm>(key: K, value: EditForm[K]) =>
    edit({ ...form, [key]: value });
  const lots = lotChoices(ammoLots, tables, form.firearmId, form.ammoLotId, showAllLots);

  const groups = discipline ? weaponGroupsForDiscipline(disciplineId) : [];
  const classes = discipline ? shooterClassesForDiscipline(disciplineId) : [];
  const offered = discipline ? eventsForDiscipline(disciplineId) : [];
  const storedEvent =
    form.eventId !== null && !offered.some((e) => e.id === form.eventId)
      ? findEvent(form.eventId)
      : undefined;
  const events = storedEvent ? [...offered, storedEvent] : offered;

  // Live rows are numbered by order (#922); a deleted one keeps the number it had.
  const numberOf = (rows: readonly EditRow[]) =>
    seriesSlots(
      null,
      rows.map((row, index) => ({ position: index + 1, isSighter: row.isSighter, isFinal: false })),
    ).map((slot) => slot.number);
  const liveRows = form.rows.filter((row) => !row.deleted);
  const liveNumbers = new Map(liveRows.map((row, i) => [row.key, numberOf(liveRows)[i]!]));
  const allNumbers = numberOf(form.rows);
  const rowLabel = (row: number) => {
    const formRow = form.rows[row - 1];
    if (formRow === undefined) return t('session.seriesTitle', { position: row });
    const number = liveNumbers.has(formRow.key)
      ? liveNumbers.get(formRow.key)!
      : allNumbers[row - 1]!;
    return number === null ? t('session.sighter') : t('session.seriesTitle', { position: number });
  };
  const positions = form.falt === null ? [] : stationPositions(form.falt.stations);
  const stationLabel = (row: number) => t('station.title', { position: positions[row - 1] ?? row });
  const text = (message: Message) => messageText(t, i18n.language, message, rowLabel, stationLabel);
  const firearmName = (id: string) => {
    const row = tables.firearms.get(id);
    return row === undefined ? null : firearmLabel(row);
  };
  // Series and station errors go under their row; Rounds Fired's under its field; the rest under the buttons.
  const rowErrors = new Map<number, string[]>();
  const stationErrors = new Map<number, string>();
  let roundsError: string | null = null;
  const lines: string[] = [];
  if (state.status.kind === 'invalid') {
    for (const error of state.status.errors) {
      const line = text(errorMessage(error));
      if (error.kind === 'stationPoints' || error.kind === 'invalidStation') {
        stationErrors.set(error.row, line);
      } else if (error.kind === 'invalidRounds') roundsError = line;
      else if ('row' in error)
        rowErrors.set(error.row, [...(rowErrors.get(error.row) ?? []), line]);
      else lines.push(line);
    }
  } else {
    lines.push(...statusMessages(state, firearmName).map(text));
  }

  const runSave = () => {
    const held = submitRequest(state);
    if (blocked !== null) return;
    setState({ status: { kind: 'working', action: 'save' }, held: null });
    const draft = toDraft(sessionId, opened.initial, form);
    void run(saveDeps(webIo(refresh), opened.opened, draft), 'save', held)
      .then((next) => {
        setState(next);
        const hash = destination(sessionId, next.status);
        if (hash !== null) {
          onDone({
            hash,
            lines: statusMessages(next, firearmName).map((m) => messageText(t, i18n.language, m)),
          });
        }
      })
      // run() catches what it calls; this is the last guard against "saving" forever (U9).
      .catch(() => setState({ status: { kind: 'failed', error: 'unknown' }, held }));
  };

  const onReload = () => {
    if (state.status.kind !== 'stale') return;
    const next = openForm(state.status.fresh, sessionId);
    setOpened(next);
    setForm(next?.initial ?? null);
    setState(IDLE);
    // The rest of the app catches up with the same server state.
    void refresh();
  };

  const onSignedIn = (userId: string) => {
    if (onReauthenticated(userId) === 'same') {
      setState((was) => ({ status: { kind: 'idle' }, held: was.held }));
    }
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    runSave();
  };
  const onFormKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
    // Enter alone never saves: Ctrl+Enter (Cmd+Enter) does.
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) runSave();
  };
  const failedWith = state.status.kind === 'failed' ? state.status.error : null;
  const detail = `#sessions/${encodeURIComponent(sessionId)}`;
  // What an empty name reads as (#975), as the phone's placeholder.
  const autoName = sessionName(
    {
      name: '',
      type: session.type as 'training' | 'competition',
      startedAt: String(session.started_at),
    },
    t,
  );

  return (
    <div className="entry edit">
      <a className="back" href={detail}>
        ← {String(session.name).trim() || autoName}
      </a>
      <form className="entry" onSubmit={onSubmit} onKeyDown={onFormKeyDown} noValidate>
        {/* Nothing changes under a save in flight (#669 R23). */}
        <fieldset className="entry-fieldset" disabled={working}>
          {/* As the phone's Edit Session (app/src/app/session/[id]/edit.tsx,
              #822): what identifies the session leads, the competition facts
              follow, and the optional location and notes fold under
              Details. Choices are segmented or chips, never a native select. */}
          <section className="card entry-fields">
            <label className="field">
              {t('session.name')}
              <input
                value={form.name}
                placeholder={autoName}
                maxLength={TEXT_LIMITS.sessions.name}
                onChange={(e) => set('name', e.target.value)}
              />
            </label>
            <DateField
              label={t('session.date')}
              value={form.date}
              onChange={(v) => set('date', v)}
            />
            <TimeField
              label={t('web.entry.time')}
              value={form.time}
              onChange={(v) => set('time', v)}
            />
            <ChoiceField
              label={t('session.firearm')}
              options={[
                { value: NONE, label: t('session.none') },
                ...firearms.map((f) => ({ value: f.id, label: f.label })),
              ]}
              value={form.firearmId ?? NONE}
              onChange={(v) => set('firearmId', v || null)}
            />
            {(showAmmoLots || opened.initial.ammoLotId !== null) && (
              <>
                <ChoiceField
                  label={t('session.ammoLot')}
                  options={[
                    { value: NONE, label: t('session.none') },
                    ...lots.shown.map((lot) => ({ value: lot.id, label: lot.label })),
                  ]}
                  value={form.ammoLotId ?? NONE}
                  onChange={(v) => set('ammoLotId', v || null)}
                />
                {lots.otherCount > 0 && (
                  <button type="button" className="text" onClick={() => setShowAllLots(true)}>
                    {t('session.ammoLotShowAll', { count: lots.otherCount })}
                  </button>
                )}
              </>
            )}
            {opened.editsRounds && (
              <label className="field">
                {t('session.roundsFired')}
                <input
                  inputMode="numeric"
                  value={form.roundsFired}
                  placeholder="0"
                  aria-invalid={roundsError !== null}
                  onChange={(e) => set('roundsFired', e.target.value)}
                />
                {roundsError && <span className="danger">{roundsError}</span>}
              </label>
            )}
            {form.falt !== null && (
              <p className="field">
                {t('session.faltResultMode')}
                <span className="read-only-value">
                  {t(
                    form.falt.resultMode === 'poangfalt'
                      ? 'session.faltResultModePoangfalt'
                      : 'session.faltResultModeFalt',
                  )}
                </span>
              </p>
            )}
          </section>

          {isCompetition && (
            <section className="card entry-fields">
              <ChoiceField
                label={t('session.competitionLevel')}
                options={[
                  // A stored session without a level keeps "None" until one is chosen.
                  ...(form.competitionLevel === null
                    ? [{ value: NONE, label: t('session.none') }]
                    : []),
                  ...COMPETITION_LEVELS.map((level) => ({
                    value: level as string,
                    label: t(`competitionLevel.${level}`),
                  })),
                ]}
                value={form.competitionLevel ?? NONE}
                onChange={(v) => set('competitionLevel', v || null)}
              />
              <label className="field check">
                <input
                  type="checkbox"
                  checked={form.isChampionship}
                  onChange={(e) => set('isChampionship', e.target.checked)}
                />
                {t('session.championship')}
              </label>
              <label className="field">
                {t('session.competitionName')}
                <input
                  value={form.competitionName}
                  placeholder={t('session.competitionNamePlaceholder')}
                  maxLength={TEXT_LIMITS.sessions.competition_name}
                  onChange={(e) => set('competitionName', e.target.value)}
                />
              </label>
              {groups.length > 0 && (
                <ChoiceField
                  label={t('session.weaponGroup')}
                  options={[
                    { value: NONE, label: t('session.none') },
                    ...groups.map((g) => ({ value: g.id, label: weaponGroupName(t, g.id) })),
                  ]}
                  value={form.weaponGroup ?? NONE}
                  onChange={(v) => set('weaponGroup', v || null)}
                />
              )}
              {classes.length > 0 && (
                <ChoiceField
                  label={t('session.shooterClass')}
                  options={[
                    { value: NONE, label: t('session.none') },
                    ...classes.map((code) => ({ value: code, label: formatShooterClass(code) })),
                  ]}
                  value={form.shooterClass ?? NONE}
                  onChange={(v) => set('shooterClass', v || null)}
                />
              )}
              {events.length > 0 && (
                <ChoiceField
                  label={t('session.event')}
                  options={[
                    { value: NONE, label: t('session.none') },
                    ...events.map((e) => ({
                      value: e.id,
                      label: t(`eventCategory.${categoryKey(e.category)}`),
                    })),
                  ]}
                  value={form.eventId ?? NONE}
                  onChange={(v) => set('eventId', v || null)}
                />
              )}
            </section>
          )}

          <details className="card form-details">
            <summary>
              {t('formsA.details')}
              <span className="muted">{t('formsA.webSessionDetailsSummary')}</span>
            </summary>
            <div className="entry-fields">
              <label className="field">
                {t('session.location')}
                <input
                  value={form.location}
                  placeholder={t('session.locationPlaceholder')}
                  maxLength={TEXT_LIMITS.sessions.location}
                  onChange={(e) => set('location', e.target.value)}
                />
              </label>
              <label className="field edit-notes">
                {t('session.notes')}
                <textarea
                  value={form.notes}
                  rows={3}
                  placeholder={t('formsA.optional')}
                  maxLength={TEXT_LIMITS.sessions.notes}
                  onChange={(e) => set('notes', e.target.value)}
                />
              </label>
            </div>
          </details>

          {opened.editsSeries && (
            <SeriesRows
              opened={opened}
              openPhotos={openPhotos}
              togglePhoto={togglePhoto}
              form={form}
              edit={edit}
              rowErrors={rowErrors}
              rowLabel={rowLabel}
            />
          )}
          {form.falt !== null && (
            <FaltStations
              falt={form.falt}
              onEdit={editFalt}
              rowErrors={stationErrors}
              positions={positions}
              onRemove={(index) => editFalt(removeStation(form.falt!, index))}
            />
          )}
          {opened.readOnly.length > 0 && (
            <section className="card">
              <ul className="edit-read-only">
                {opened.readOnly.map((row) => (
                  <li key={row.id}>
                    <span className="muted">
                      {t(
                        row.kind === 'final' ? 'web.edit.finalSeries' : 'web.edit.totalOnlySeries',
                        {
                          position: row.number ?? t('session.sighter'),
                        },
                      )}
                    </span>
                    <span className="read-only-shots">{row.text}</span>
                    {row.photo !== null && (
                      <>
                        <PhotoBadge
                          open={openPhotos.has(row.id)}
                          panelId={`edit-photo-${row.id}`}
                          onToggle={() => togglePhoto(row.id)}
                        />
                        {openPhotos.has(row.id) && (
                          <PhotoPanel
                            photo={row.photo}
                            id={`edit-photo-${row.id}`}
                            alt={t(
                              row.kind === 'final'
                                ? 'web.edit.finalSeries'
                                : 'web.edit.totalOnlySeries',
                              { position: row.number ?? t('session.sighter') },
                            )}
                          />
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ul>
              <p className="muted">{t('web.edit.readOnly')}</p>
            </section>
          )}

          <section className="entry-actions">
            {/* While a request is held, the one action resends it (#669 R13). */}
            <button type="submit" disabled={blocked !== null}>
              {state.held === null ? t('session.saveChanges') : t('web.entry.retry')}
            </button>
            <a className="button secondary" href={detail}>
              {t('common.cancel')}
            </a>
            <div className="entry-status" role="status">
              {blocked === 'offline' && <p className="danger">{t('web.entry.offline')}</p>}
              {lines.map((line) => (
                <p key={line} className={state.status.kind === 'working' ? 'muted' : 'danger'}>
                  {line}
                </p>
              ))}
              {state.status.kind === 'stale' && (
                <button type="button" className="secondary" onClick={onReload}>
                  {t('web.edit.reload')}
                </button>
              )}
            </div>
          </section>
        </fieldset>
      </form>
      {/* Outside the form: a form cannot nest in another. */}
      {failedWith === 'unauthenticated' && <SignInAgain onSignedIn={onSignedIn} />}
    </div>
  );
}

function SeriesRows({
  opened,
  openPhotos,
  togglePhoto,
  form,
  edit,
  rowErrors,
  rowLabel,
}: {
  opened: OpenedForm;
  openPhotos: ReadonlySet<string>;
  togglePhoto: (id: string) => void;
  form: EditForm;
  edit: (next: EditForm) => void;
  rowErrors: ReadonlyMap<number, string[]>;
  rowLabel: (row: number) => string;
}) {
  const { t } = useTranslation();
  const { mode, fixed } = opened;
  return (
    <section className="card series-rows edit-series">
      {form.rows.map((row, index) => {
        const summary = rowSummary(row.text, mode);
        const errors = rowErrors.get(index + 1) ?? [];
        return (
          <div key={row.key} className={row.deleted ? 'series-row deleted' : 'series-row'}>
            <div className="edit-row-label">
              <label htmlFor={`edit-row-${row.key}`}>{rowLabel(index + 1)}</label>
              {row.photo !== null && row.id !== null && (
                <PhotoBadge
                  open={openPhotos.has(row.id)}
                  panelId={`edit-photo-${row.id}`}
                  onToggle={() => togglePhoto(row.id!)}
                />
              )}
            </div>
            <input
              id={`edit-row-${row.key}`}
              className="shots"
              value={row.text}
              autoComplete="off"
              spellCheck={false}
              disabled={row.deleted}
              aria-invalid={errors.length > 0 || !summary.ok}
              onChange={(e) => edit(setRow(form, row.key, { text: e.target.value }))}
            />
            <span className="row-summary">
              {summary.ok && summary.shots > 0 && !row.deleted
                ? t('web.entry.rowSummary', {
                    total: tenthsToScore(summary.totalTenths).toFixed(mode === 'decimal' ? 1 : 0),
                    innerTens: summary.innerTens,
                  })
                : ''}
            </span>
            {/* A row added to a fixed format is never a sighter (the phone cannot add one). */}
            {!fixed || row.id !== null ? (
              <label className="check">
                <input
                  type="checkbox"
                  tabIndex={-1}
                  checked={row.isSighter}
                  disabled={row.deleted || !canMarkSighter(form, row.key)}
                  onChange={(e) => edit(setRow(form, row.key, { isSighter: e.target.checked }))}
                />
                {t('session.sighter')}
              </label>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="secondary small"
              onClick={() => edit(setRow(form, row.key, { deleted: !row.deleted }))}
            >
              {row.deleted ? t('web.edit.undo') : t('session.deleteSeries')}
            </button>
            {row.photo !== null && row.id !== null && openPhotos.has(row.id) && (
              <PhotoPanel photo={row.photo} id={`edit-photo-${row.id}`} alt={rowLabel(index + 1)} />
            )}
            {errors.map((message) => (
              <p key={message} className="danger row-error">
                {message}
              </p>
            ))}
          </div>
        );
      })}
      <div>
        <button type="button" className="secondary" onClick={() => edit(addRow(form))}>
          {t('session.addSeries')}
        </button>
      </div>
    </section>
  );
}
