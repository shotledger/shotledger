// Photo-scoring marks from the pulled rows, in the shapes the phone's queries
// return (app/src/db/queries/shot-marks.ts): `marksBySession` mirrors
// `listMarksBySession`, `marksForSession` mirrors `listMarksForSession`.
// docs/specs/sync-shot-marks-spec.md §3.5.
//
// A mark counts when it, its shot, its series and its session are all live
// (the pull keeps live rows only; the deleted_at check holds for any other
// source). A sighter series is left out, as on the phone, because sighters are
// volume, never score.
import type { CrossSessionMarks } from '../../../app/src/features/stats/cross-session-group';
import type { GroupMark } from '../../../app/src/features/photo-scoring/session-group';
import type { PulledTables } from '../pull';

type Row = Record<string, unknown>;

interface Joined extends GroupMark {
  shotId: string;
  seriesId: string;
  position: number;
  session: Row;
}

const live = (row: Row | undefined): row is Row => row !== undefined && row.deleted_at == null;

function joinedMarks(tables: PulledTables): Joined[] {
  const joined: Joined[] = [];
  for (const mark of tables.shot_marks.values()) {
    if (!live(mark)) continue;
    const shot = tables.shots.get(mark.shot_id as string);
    if (!live(shot)) continue;
    const series = tables.series.get(shot.series_id as string);
    if (!live(series) || series.is_sighter === 1) continue;
    const session = tables.sessions.get(series.session_id as string);
    if (!live(session)) continue;
    joined.push({
      shotId: shot.id as string,
      seriesId: series.id as string,
      seriesPosition: series.position as number,
      position: shot.position as number,
      xMm: mark.x_mm as number,
      yMm: mark.y_mm as number,
      caliberMm: mark.caliber_mm as number,
      valueTenths: shot.value_tenths as number,
      isInnerTen: shot.is_inner_ten === 1,
      session,
    });
  }
  return joined;
}

const byPosition = (a: Joined, b: Joined) =>
  a.seriesPosition - b.seriesPosition || a.position - b.position;

function stored({ session: _session, ...mark }: Joined) {
  return mark;
}

/** One session's marks, by series then shot position (`listMarksForSession`). */
export function marksForSession(tables: PulledTables, sessionId: string) {
  return joinedMarks(tables)
    .filter((mark) => mark.session.id === sessionId)
    .sort(byPosition)
    .map(stored);
}

/** Every session's marks, oldest session first (`listMarksBySession`). */
export function marksBySession(tables: PulledTables): CrossSessionMarks[] {
  const ordered = joinedMarks(tables).sort(
    (a, b) =>
      (a.session.started_at as string).localeCompare(b.session.started_at as string) ||
      byPosition(a, b),
  );
  const bySession = new Map<string, CrossSessionMarks & { marks: GroupMark[] }>();
  for (const mark of ordered) {
    const sessionId = mark.session.id as string;
    let entry = bySession.get(sessionId);
    if (!entry) {
      entry = {
        sessionId,
        startedAt: mark.session.started_at as string,
        disciplineId: mark.session.discipline_id as string,
        programId: (mark.session.program_id as string | null) ?? null,
        marks: [],
      };
      bySession.set(sessionId, entry);
    }
    entry.marks.push(stored(mark));
  }
  return [...bySession.values()];
}
