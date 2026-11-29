import { describe, expect, it } from 'vitest';

import {
  analyzeMark,
  buildMicDiagnosticsJson,
  DEFAULT_NOISE_FLOOR_OPTIONS,
  EVENT_EXCESS_DB,
  DEFAULT_MARK_WINDOW,
  MAX_DIAGNOSTIC_SAMPLES,
  MIC_DIAGNOSTICS_FORMAT,
  MIC_DIAGNOSTICS_VERSION,
  MicDiagnosticsRecorder,
  NoiseFloorTracker,
  type MicDiagnosticsMeta,
} from './mic-diagnostics';

const META: MicDiagnosticsMeta = {
  generatedAt: '2026-09-11T10:00:00.000Z',
  appVersion: '1.2.3',
  platform: 'android',
  osVersion: '14',
  deviceName: 'Test Device',
  sampleIntervalMs: 60,
};

describe('NoiseFloorTracker', () => {
  it('starts at the configured floor', () => {
    expect(new NoiseFloorTracker({ initialDb: -45 }).current).toBe(-45);
  });

  it('rises far more slowly than it falls', () => {
    const rising = new NoiseFloorTracker({ initialDb: -60 });
    const falling = new NoiseFloorTracker({ initialDb: -20 });

    const afterRise = rising.push(-20) - -60;
    const afterFall = -20 - falling.push(-60);

    expect(afterRise).toBeGreaterThan(0);
    expect(afterFall).toBeGreaterThan(afterRise);
  });

  it('moves by the configured fraction of the gap on each side', () => {
    expect(new NoiseFloorTracker({ initialDb: -20 }).push(-60)).toBeCloseTo(-23.2, 10);
    expect(new NoiseFloorTracker({ initialDb: -60 }).push(-20)).toBeCloseTo(-59.84, 10);
  });

  it('barely moves for a single loud transient', () => {
    const tracker = new NoiseFloorTracker({ initialDb: -50 });
    for (let i = 0; i < 200; i += 1) tracker.push(-50);
    const before = tracker.current;
    tracker.push(0);
    expect(tracker.current - before).toBeLessThan(1);
  });

  it('converges towards a steady level', () => {
    const tracker = new NoiseFloorTracker({ initialDb: -60 });
    for (let i = 0; i < 5_000; i += 1) tracker.push(-40);
    expect(tracker.current).toBeCloseTo(-40, 1);
  });

  it('ignores a non-finite level', () => {
    const tracker = new NoiseFloorTracker({ initialDb: -50 });
    expect(tracker.push(Number.NaN)).toBe(-50);
    expect(tracker.current).toBe(-50);
  });

  it('rejects rates outside (0, 1]', () => {
    expect(() => new NoiseFloorTracker({ riseRate: 0 })).toThrow(/riseRate/);
    expect(() => new NoiseFloorTracker({ riseRate: 1.5 })).toThrow(/riseRate/);
    expect(() => new NoiseFloorTracker({ fallRate: -0.1 })).toThrow(/fallRate/);
    expect(() => new NoiseFloorTracker({ initialDb: Number.NaN })).toThrow(/initialDb/);
  });
});

describe('MicDiagnosticsRecorder', () => {
  it('records samples with the floor in force at each one', () => {
    const recorder = new MicDiagnosticsRecorder();
    recorder.push(0, -50);
    recorder.push(60, -10);

    const { samples } = recorder.getSnapshot();
    expect(samples).toHaveLength(2);
    expect(samples[1]?.db).toBe(-10);
    expect(samples[1]?.noiseFloorDb).toBeLessThan(-40);
  });

  it('ignores a non-finite level or a negative time', () => {
    const recorder = new MicDiagnosticsRecorder();
    expect(recorder.push(-1, -50)).toBeNull();
    expect(recorder.push(0, Number.NaN)).toBeNull();
    expect(recorder.push(Number.POSITIVE_INFINITY, -50)).toBeNull();
    expect(recorder.getSnapshot().samples).toHaveLength(0);
  });

  it('holds the peak and can clear it back to the current level', () => {
    const recorder = new MicDiagnosticsRecorder();
    recorder.push(0, -50);
    recorder.push(60, -5);
    recorder.push(120, -48);
    expect(recorder.getLiveStats().peakDb).toBe(-5);

    recorder.resetPeak();
    expect(recorder.getLiveStats().peakDb).toBe(-48);
  });

  it('keeps the newest samples and counts the dropped ones', () => {
    const recorder = new MicDiagnosticsRecorder({ maxSamples: 3 });
    for (let i = 0; i < 5; i += 1) recorder.push(i * 60, -50 + i);

    const snapshot = recorder.getSnapshot();
    expect(snapshot.samples.map((s) => s.atMs)).toEqual([120, 180, 240]);
    expect(snapshot.droppedSampleCount).toBe(2);
    expect(snapshot.totalSampleCount).toBe(5);
    expect(recorder.getLiveStats().sampleCount).toBe(3);
  });

  it('keeps every sample when the buffer is exactly full', () => {
    const recorder = new MicDiagnosticsRecorder({ maxSamples: 3 });
    for (let i = 0; i < 3; i += 1) recorder.push(i * 60, -50 + i);

    const snapshot = recorder.getSnapshot();
    expect(snapshot.samples.map((s) => s.atMs)).toEqual([0, 60, 120]);
    expect(snapshot.droppedSampleCount).toBe(0);
    expect(recorder.getLiveStats().sampleCount).toBe(3);
  });

  it('reports the lowest level wherever it falls in the recording', () => {
    const recorder = new MicDiagnosticsRecorder();
    recorder.push(0, -30);
    recorder.push(60, -70);
    recorder.push(120, -20);

    const snapshot = recorder.getSnapshot();
    expect(snapshot.minDb).toBe(-70);
    expect(snapshot.maxDb).toBe(-20);
  });

  it('analyzes a mark made when the buffer is exactly full', () => {
    const recorder = new MicDiagnosticsRecorder({ maxSamples: 3 });
    recorder.push(0, -50);
    recorder.push(60, -10);
    recorder.push(120, -50);
    recorder.mark(120);

    expect(recorder.getLiveStats().lastMark?.peakDb).toBe(-10);
  });

  it('reports duration and the retained level range', () => {
    const recorder = new MicDiagnosticsRecorder();
    recorder.push(100, -40);
    recorder.push(400, -12);
    recorder.push(700, -55);

    const snapshot = recorder.getSnapshot();
    expect(snapshot.durationMs).toBe(600);
    expect(snapshot.maxDb).toBe(-12);
    expect(snapshot.minDb).toBe(-55);
  });

  it('is empty, not broken, before the first sample', () => {
    const snapshot = new MicDiagnosticsRecorder().getSnapshot();
    expect(snapshot.durationMs).toBe(0);
    expect(snapshot.minDb).toBeNull();
    expect(snapshot.maxDb).toBeNull();
    expect(snapshot.noiseFloorDb).toBe(DEFAULT_NOISE_FLOOR_OPTIONS.initialDb);
    expect(new MicDiagnosticsRecorder().getLiveStats().currentDb).toBeNull();
  });

  it('numbers marks in order and analyzes the newest one', () => {
    const recorder = new MicDiagnosticsRecorder();
    recorder.push(0, -50);
    recorder.push(60, -4);
    recorder.mark(60);

    const stats = recorder.getLiveStats();
    expect(stats.markCount).toBe(1);
    expect(stats.lastMark?.index).toBe(0);
    expect(stats.lastMark?.peakDb).toBe(-4);
    expect(stats.lastMark?.excessDb).toBeGreaterThan(EVENT_EXCESS_DB);
  });

  it('ignores a negative mark time', () => {
    const recorder = new MicDiagnosticsRecorder();
    expect(recorder.mark(-5)).toBeNull();
    expect(recorder.getLiveStats().markCount).toBe(0);
  });

  it('clears everything on reset, floor included', () => {
    const recorder = new MicDiagnosticsRecorder();
    for (let i = 0; i < 100; i += 1) recorder.push(i * 60, -10);
    recorder.mark(120);
    recorder.reset();

    const snapshot = recorder.getSnapshot();
    expect(snapshot.samples).toHaveLength(0);
    expect(snapshot.marks).toHaveLength(0);
    expect(snapshot.totalSampleCount).toBe(0);
    expect(snapshot.droppedSampleCount).toBe(0);
    expect(snapshot.noiseFloorDb).toBe(DEFAULT_NOISE_FLOOR_OPTIONS.initialDb);
    expect(recorder.getLiveStats().lastMark).toBeNull();
  });

  it('rejects a nonsensical buffer size', () => {
    expect(() => new MicDiagnosticsRecorder({ maxSamples: 0 })).toThrow(/maxSamples/);
    expect(() => new MicDiagnosticsRecorder({ maxSamples: 1.5 })).toThrow(/maxSamples/);
  });

  it('bounds itself at the documented default', () => {
    expect(MAX_DIAGNOSTIC_SAMPLES).toBe(20_000);
  });
});

describe('analyzeMark', () => {
  const samples = [
    { atMs: 0, db: -50, noiseFloorDb: -50 },
    { atMs: 900, db: -50, noiseFloorDb: -50 },
    { atMs: 960, db: -8, noiseFloorDb: -50 },
    { atMs: 1_020, db: -20, noiseFloorDb: -49 },
    { atMs: 1_080, db: -48, noiseFloorDb: -49 },
    { atMs: 2_000, db: -2, noiseFloorDb: -50 },
  ];

  it('finds the peak and its excess over the floor within the window', () => {
    const analysis = analyzeMark(samples, { index: 0, atMs: 1_100 });
    expect(analysis.peakDb).toBe(-8);
    expect(analysis.noiseFloorDb).toBe(-50);
    expect(analysis.excessDb).toBe(42);
  });

  it('counts the samples the event spans, not every sample in the window', () => {
    // -8 and -20 clear floor + 10 dB; -50 and -48 do not.
    expect(analyzeMark(samples, { index: 0, atMs: 1_100 }).samplesAboveFloor).toBe(2);
  });

  it('ignores a louder event outside the window', () => {
    // 2_000 is beyond a tight custom window, though inside the 6 s default.
    expect(
      analyzeMark(samples, { index: 0, atMs: 1_100 }, { lookbackMs: 600, lookaheadMs: 200 }).peakDb,
    ).not.toBe(-2);
  });

  it('reaches back much further than forward, since the tap follows the shot', () => {
    expect(DEFAULT_MARK_WINDOW.lookbackMs).toBeGreaterThan(DEFAULT_MARK_WINDOW.lookaheadMs);
    // The measured reaction ran to about 4 s at the range, so the window has
    // to cover that and then some.
    expect(DEFAULT_MARK_WINDOW.lookbackMs).toBeGreaterThanOrEqual(5_000);
  });

  it('reports how late the mark was, so the window can be narrowed from evidence', () => {
    // The loudest thing in the window is -2 at 2_000; the mark is at 4_960,
    // so the shot was pressed for just under three seconds after the fact.
    const analysis = analyzeMark(samples, { index: 0, atMs: 4_960 });
    expect(analysis.peakDb).toBe(-2);
    expect(analysis.peakOffsetMs).toBe(2_960);
  });

  it('still finds a shot marked four seconds late', () => {
    // The old 600 ms window found nothing this far out; that is the bug.
    expect(
      analyzeMark(samples, { index: 0, atMs: 4_960 }, { lookbackMs: 600, lookaheadMs: 200 }).peakDb,
    ).toBeNull();
    expect(analyzeMark(samples, { index: 0, atMs: 4_960 }).peakDb).not.toBeNull();
  });

  it('measures the contiguous event, not every loud sample in six seconds', () => {
    // Two separate loud events sit in the default window: -8/-20 around 960,
    // and -2 alone at 2_000. Only the run containing the peak is the event.
    expect(analyzeMark(samples, { index: 0, atMs: 2_100 }).samplesAboveFloor).toBe(1);
  });

  it('counts the loud samples before the peak as well as after it', () => {
    // The event fades in as well as out. Counting only forwards from the peak
    // would undercount every shot whose rise the meter caught.
    const rising = [
      { atMs: 0, db: -50, noiseFloorDb: -50 },
      { atMs: 100, db: -30, noiseFloorDb: -50 },
      { atMs: 160, db: -5, noiseFloorDb: -50 },
      { atMs: 220, db: -25, noiseFloorDb: -50 },
      { atMs: 280, db: -49, noiseFloorDb: -50 },
    ];
    const analysis = analyzeMark(rising, { index: 0, atMs: 300 });
    expect(analysis.peakDb).toBe(-5);
    expect(analysis.samplesAboveFloor).toBe(3);
  });

  it('stops at the first quiet sample before the peak', () => {
    // Contiguous means contiguous: an earlier loud sample separated by a
    // quiet one belongs to a different event and must not be counted.
    const twoEvents = [
      { atMs: 0, db: -20, noiseFloorDb: -50 },
      { atMs: 100, db: -49, noiseFloorDb: -50 },
      { atMs: 160, db: -30, noiseFloorDb: -50 },
      { atMs: 220, db: -5, noiseFloorDb: -50 },
    ];
    expect(analyzeMark(twoEvents, { index: 0, atMs: 240 }).samplesAboveFloor).toBe(2);
  });

  it('includes a sample exactly at the start of the window', () => {
    const edge = [{ atMs: 1_000, db: -5, noiseFloorDb: -50 }];
    const mark = { index: 0, atMs: 1_000 + DEFAULT_MARK_WINDOW.lookbackMs };
    expect(analyzeMark(edge, mark).peakDb).toBe(-5);
  });

  it('takes the earliest sample when two share the peak level', () => {
    const tied = [
      { atMs: 100, db: -10, noiseFloorDb: -50 },
      { atMs: 160, db: -10, noiseFloorDb: -50 },
      { atMs: 220, db: -40, noiseFloorDb: -50 },
    ];
    expect(analyzeMark(tied, { index: 0, atMs: 300 }).peakOffsetMs).toBe(200);
  });

  it('counts no loud samples when the peak is under the event threshold', () => {
    const quiet = [
      { atMs: 100, db: -41, noiseFloorDb: -50 },
      { atMs: 160, db: -45, noiseFloorDb: -50 },
    ];
    expect(analyzeMark(quiet, { index: 0, atMs: 200 }).samplesAboveFloor).toBe(0);
  });

  it('counts samples sitting exactly at the event threshold', () => {
    const edge = [
      { atMs: 100, db: -40, noiseFloorDb: -50 },
      { atMs: 160, db: -30, noiseFloorDb: -50 },
      { atMs: 220, db: -40, noiseFloorDb: -50 },
    ];
    expect(analyzeMark(edge, { index: 0, atMs: 240 }).samplesAboveFloor).toBe(3);
    const lone = [{ atMs: 100, db: -40, noiseFloorDb: -50 }];
    expect(analyzeMark(lone, { index: 0, atMs: 200 }).samplesAboveFloor).toBe(1);
  });

  it('counts a loud sample at the very start of the window', () => {
    const first = [
      { atMs: 100, db: -30, noiseFloorDb: -50 },
      { atMs: 160, db: -5, noiseFloorDb: -50 },
    ];
    expect(analyzeMark(first, { index: 0, atMs: 200 }).samplesAboveFloor).toBe(2);
  });

  it('honors a custom window', () => {
    expect(
      analyzeMark(samples, { index: 0, atMs: 1_000 }, { lookbackMs: 20, lookaheadMs: 20 }).peakDb,
    ).toBe(-20);
  });

  it('reports nulls when no sample fell in the window', () => {
    const analysis = analyzeMark(samples, { index: 3, atMs: 60_000 });
    expect(analysis).toEqual({
      index: 3,
      atMs: 60_000,
      peakDb: null,
      noiseFloorDb: null,
      excessDb: null,
      samplesAboveFloor: 0,
      peakOffsetMs: null,
    });
  });
});

describe('buildMicDiagnosticsJson', () => {
  function recorded() {
    const recorder = new MicDiagnosticsRecorder();
    recorder.push(0, -50);
    recorder.push(60, -50);
    recorder.push(120, -6);
    recorder.mark(120);
    return recorder;
  }

  it('leads with the format and version so a consumer can dispatch', () => {
    const json = buildMicDiagnosticsJson(recorded().getSnapshot(), META);
    expect(Object.keys(json).slice(0, 2)).toEqual(['format', 'version']);
    expect(json.format).toBe(MIC_DIAGNOSTICS_FORMAT);
    expect(json.version).toBe(MIC_DIAGNOSTICS_VERSION);
  });

  it('carries every retained sample, oldest first', () => {
    const json = buildMicDiagnosticsJson(recorded().getSnapshot(), META);
    expect(json.samples.map((s) => s.atMs)).toEqual([0, 60, 120]);
    expect(json.summary.sampleCount).toBe(3);
    expect(json.summary.durationMs).toBe(120);
    expect(json.summary.maxDb).toBe(-6);
  });

  it('analyzes each mark in the document', () => {
    const json = buildMicDiagnosticsJson(recorded().getSnapshot(), META);
    expect(json.summary.markCount).toBe(1);
    expect(json.marks).toHaveLength(1);
    expect(json.marks[0]?.peakDb).toBe(-6);
  });

  it('records the parameters a reading was derived under', () => {
    const json = buildMicDiagnosticsJson(recorded().getSnapshot(), META, { riseRate: 0.5 });
    expect(json.noiseFloor.riseRate).toBe(0.5);
    expect(json.noiseFloor.fallRate).toBe(DEFAULT_NOISE_FLOOR_OPTIONS.fallRate);
    expect(json.eventExcessDb).toBe(EVENT_EXCESS_DB);
    expect(json.markWindow).toEqual(DEFAULT_MARK_WINDOW);
    expect(json.sampleIntervalMs).toBe(60);
  });

  it('normalizes optional metadata to nulls', () => {
    const json = buildMicDiagnosticsJson(new MicDiagnosticsRecorder().getSnapshot(), {
      generatedAt: META.generatedAt,
      appVersion: META.appVersion,
      platform: 'ios',
      sampleIntervalMs: 60,
      note: '   ',
    });
    expect(json.device).toEqual({ platform: 'ios', osVersion: null, name: null });
    expect(json.note).toBeNull();
    expect(json.summary.minDb).toBeNull();
    expect(json.samples).toEqual([]);
  });

  it('keeps a trimmed note', () => {
    const json = buildMicDiagnosticsJson(recorded().getSnapshot(), { ...META, note: '  .22 LR ' });
    expect(json.note).toBe('.22 LR');
  });

  it('serializes to JSON without losing anything', () => {
    const json = buildMicDiagnosticsJson(recorded().getSnapshot(), META);
    expect(JSON.parse(JSON.stringify(json))).toEqual(json);
  });
});

describe('MicDiagnosticsRecorder.isEmpty', () => {
  it('is true before anything is recorded', () => {
    expect(new MicDiagnosticsRecorder().isEmpty()).toBe(true);
  });

  it('is false once a sample has arrived', () => {
    const r = new MicDiagnosticsRecorder();
    r.push(0, -40);
    expect(r.isEmpty()).toBe(false);
  });

  it('is false once a mark has been made, even with no samples', () => {
    const r = new MicDiagnosticsRecorder();
    r.mark(0);
    expect(r.isEmpty()).toBe(false);
  });

  it('is true again after a reset — a genuinely new recording', () => {
    const r = new MicDiagnosticsRecorder();
    r.push(0, -40);
    r.mark(10);
    r.reset();
    expect(r.isEmpty()).toBe(true);
  });

  it('keeps a resumed recording on one timeline', () => {
    // The bug this exists to stop: a second run restarting at zero puts two
    // unrelated moments at the same atMs, and a mark window then spans both.
    const r = new MicDiagnosticsRecorder();
    r.push(0, -40);
    r.push(100, -40);
    // Host resumes: isEmpty() is false, so it keeps the original epoch and
    // pushes continue past the old times rather than restarting.
    expect(r.isEmpty()).toBe(false);
    r.push(5_000, -20);
    const times = r.getSnapshot().samples.map((s) => s.atMs);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
