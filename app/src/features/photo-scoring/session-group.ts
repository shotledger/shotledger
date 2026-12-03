// The Group view's figures for one session's marks. Pure, so the phone
// (use-session-group.ts) and the web session detail run the same function
// (docs/specs/sync-shot-marks-spec.md §3.5). Spec of the view:
// docs/specs/photo-scoring-phase1-spec.md §7.
//
// Relative imports only: web/ imports this file (eslint.config.mjs).
import {
  analyzeGroup,
  analyzePointsLost,
  getTargetFace,
  seriesTargetFace,
  type GroupAnalysis,
  type PointsLostAnalysis,
  type TargetFaceDefinition,
} from '@shotledger/shared';

import { busiestBucket } from './face-buckets';

/** What the figures read from a mark (`StoredMark` on the phone). */
export interface GroupMark {
  seriesPosition: number;
  xMm: number;
  yMm: number;
  caliberMm: number;
  valueTenths: number;
  isInnerTen: boolean;
}

export interface SessionGroup<M extends GroupMark = GroupMark> {
  readonly marks: readonly M[];
  readonly analysis: GroupAnalysis;
  readonly pointsLost: PointsLostAnalysis;
  readonly target: TargetFaceDefinition;
}

/**
 * Null when the session has no marks: only sessions that HAVE marks get the
 * view, so every session that predates photo scoring does not grow an empty
 * tab. `marks` are the session's, sighters already left out.
 */
export function sessionGroup<M extends GroupMark>(
  all: readonly M[],
  disciplineId: string,
  programId: string | null,
): SessionGroup<M> | null {
  if (all.length === 0) return null;

  const chosen = busiestBucket(all, (mark) =>
    seriesTargetFace(disciplineId, programId, mark.seriesPosition),
  );
  const target = chosen ? getTargetFace(chosen.key) : undefined;
  // A mark can only have been made against a known face, but a face id could
  // be edited in a later data file — better to hide the view than to plot
  // millimeters against the wrong ring scale.
  if (!chosen || !target) return null;
  const marks = chosen.items;

  const analysis = analyzeGroup(marks.map((m) => ({ xMm: m.xMm, yMm: m.yMm })));
  if (!analysis) return null;

  // marks.length > 0 was already checked above, so this cannot be null.
  const pointsLost = analyzePointsLost(marks, target) as PointsLostAnalysis;

  return { marks, analysis, pointsLost, target };
}
