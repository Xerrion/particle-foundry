import type { DrawStamp } from "../engine-client/wasm";

/** Scene state that the preview published. */
export interface StateStamp {
  epoch: number;
  tick: number;
  stateRevision: number;
  acceptedTimeS: number;
}

const PUBLICATION_KINDS = [
  "start",
  "advance",
  "paint",
  "probe",
  "reset",
  "pause",
  "resume",
] as const;
export type PublicationKind = (typeof PUBLICATION_KINDS)[number];

const CONTROL_KINDS = ["resume", "pause", "reset", "hidden", "tick60"] as const;
/** Controls that a page handler records. The recorder writes `tick60` itself. */
export type ControlKind = Exclude<(typeof CONTROL_KINDS)[number], "tick60">;

const DRAW_OUTCOMES = ["presented", "skipped", "unstamped"] as const;
const INPUT_OUTCOMES = ["queued", "committed", "rejected", "discarded"] as const;
const INPUT_REASONS = [
  "unavailable",
  "outside",
  "material",
  "queueFull",
  "commitFailed",
  "epoch",
  "reset",
  "failure",
] as const;
/** Why the preview refused an input before or at commit. */
export type InputRejection =
  | "unavailable"
  | "outside"
  | "material"
  | "queueFull"
  | "commitFailed";
/** Why a queued command left the queue without a commit. */
export type InputDiscard = "epoch" | "reset" | "failure";

/** Completed ticks after Resume that end the short-throughput interval. */
const THROUGHPUT_TICKS = 60;

function codes<T extends string>(names: readonly T[]): Record<T, number> {
  return Object.fromEntries(names.map((name, code) => [name, code])) as Record<
    T,
    number
  >;
}

const PUBLICATION = codes(PUBLICATION_KINDS);
const CONTROL = codes(CONTROL_KINDS);
const DRAW = codes(DRAW_OUTCOMES);
const OUTCOME = codes(INPUT_OUTCOMES);
const REASON = codes(INPUT_REASONS);

/** Fixed-capacity columns. Missing values are NaN and export as null. */
class Table<C extends string> {
  readonly column: Record<C, Float64Array>;
  length = 0;

  constructor(names: readonly C[], capacity: number) {
    this.column = Object.fromEntries(
      names.map((name) => [name, new Float64Array(capacity)]),
    ) as Record<C, Float64Array>;
  }

  rows<R>(read: (row: number) => R): R[] {
    return Array.from({ length: this.length }, (_unused, row) => read(row));
  }
}

function value(column: Float64Array, row: number): number | null {
  const entry = column[row] as number;
  return Number.isNaN(entry) ? null : entry;
}

export interface PublicationRecord {
  monoMs: number;
  kind: PublicationKind;
  epoch: number;
  stateRevision: number;
  tick: number;
  acceptedTimeS: number;
}

export interface DrawRecord {
  monoMs: number;
  outcome: (typeof DRAW_OUTCOMES)[number];
  drawSeq: number | null;
  epoch: number | null;
  stateRevision: number | null;
  tick: number | null;
  tagged: boolean | null;
}

export interface InputRecord {
  inputId: number;
  segment: boolean;
  domTimeStamp: number;
  outcome: (typeof INPUT_OUTCOMES)[number];
  reason: (typeof INPUT_REASONS)[number] | null;
  epoch: number | null;
  acceptedMs: number | null;
  queueDepth: number | null;
  commitTick: number | null;
  commitMs: number | null;
  commitRevision: number | null;
  endedMs: number | null;
}

export interface ControlRecord {
  monoMs: number;
  kind: (typeof CONTROL_KINDS)[number];
  domTimeStamp: number | null;
  epoch: number | null;
  stateRevision: number | null;
  tick: number | null;
  acceptedTimeS: number | null;
  resumeMonoMs: number | null;
  resumeTick: number | null;
}

export interface RecorderSnapshot {
  capacity: number;
  overflowed: boolean;
  recording: boolean;
  startedAtMonoMs: number;
  pointerdowns: number;
  publications: PublicationRecord[];
  draws: DrawRecord[];
  inputs: InputRecord[];
  controls: ControlRecord[];
}

/**
 * Records qualification timing in preallocated typed columns.
 * Each table holds `capacity` rows. When any table is full the recorder sets
 * `overflowed`, stops recording and freezes every row until `clear()`.
 * All times are `performance.now()` milliseconds.
 */
export class QualificationRecorder {
  /** Callers check this flag before they gather values for a record. */
  recording: boolean;
  overflowed = false;
  startedAtMonoMs = performance.now();
  /** Page ordinal of the latest pointerdown. Zero before the first one. */
  inputId = 0;

  private readonly publications: Table<
    "monoMs" | "kind" | "epoch" | "stateRevision" | "tick" | "acceptedTimeS"
  >;
  private readonly draws: Table<
    "monoMs" | "outcome" | "drawSeq" | "epoch" | "stateRevision" | "tick" | "tagged"
  >;
  private readonly inputs: Table<
    | "inputId"
    | "segment"
    | "domTimeStamp"
    | "outcome"
    | "reason"
    | "epoch"
    | "acceptedMs"
    | "queueDepth"
    | "commitTick"
    | "commitRevision"
    | "endMs"
  >;
  private readonly controls: Table<
    | "monoMs"
    | "kind"
    | "domTimeStamp"
    | "epoch"
    | "stateRevision"
    | "tick"
    | "acceptedTimeS"
    | "resumeMonoMs"
    | "resumeTick"
  >;
  /** Input serial of row 0. Serials stay unique across `clear()`. */
  private serialBase = 0;
  private throughputEpoch = Number.NaN;
  private throughputTarget = Number.NaN;
  private throughputResumeMs = Number.NaN;
  private throughputResumeTick = Number.NaN;

  constructor(
    readonly capacity: number,
    recording: boolean,
  ) {
    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      throw new RangeError("Recorder capacity must be a positive integer");
    }
    this.recording = recording;
    this.publications = new Table(
      ["monoMs", "kind", "epoch", "stateRevision", "tick", "acceptedTimeS"],
      capacity,
    );
    this.draws = new Table(
      ["monoMs", "outcome", "drawSeq", "epoch", "stateRevision", "tick", "tagged"],
      capacity,
    );
    this.inputs = new Table(
      [
        "inputId",
        "segment",
        "domTimeStamp",
        "outcome",
        "reason",
        "epoch",
        "acceptedMs",
        "queueDepth",
        "commitTick",
        "commitRevision",
        "endMs",
      ],
      capacity,
    );
    this.controls = new Table(
      [
        "monoMs",
        "kind",
        "domTimeStamp",
        "epoch",
        "stateRevision",
        "tick",
        "acceptedTimeS",
        "resumeMonoMs",
        "resumeTick",
      ],
      capacity,
    );
  }

  /** Enables or disables new records. A full recorder needs `clear()` first. */
  setRecording(enabled: boolean): void {
    if (enabled && this.overflowed) {
      throw new Error("The qualification log is full. Export it, then call clear().");
    }
    this.recording = enabled;
    if (!enabled) this.disarmThroughput();
  }

  /** Drops all rows and restarts the clock origin. The pointerdown ordinal continues. */
  clear(): void {
    this.serialBase += this.inputs.length;
    this.publications.length = 0;
    this.draws.length = 0;
    this.inputs.length = 0;
    this.controls.length = 0;
    this.overflowed = false;
    this.startedAtMonoMs = performance.now();
    this.disarmThroughput();
  }

  /** Counts one page pointerdown. It runs whether or not recording is on. */
  pointerdown(): void {
    this.inputId += 1;
  }

  publication(kind: PublicationKind, stamp: StateStamp): void {
    const row = this.reserve(this.publications);
    if (row < 0) return;
    const monoMs = performance.now();
    const column = this.publications.column;
    column.monoMs[row] = monoMs;
    column.kind[row] = PUBLICATION[kind];
    column.epoch[row] = stamp.epoch;
    column.stateRevision[row] = stamp.stateRevision;
    column.tick[row] = stamp.tick;
    column.acceptedTimeS[row] = stamp.acceptedTimeS;
    if (Number.isNaN(this.throughputTarget)) return;
    if (stamp.epoch !== this.throughputEpoch) {
      this.disarmThroughput();
    } else if (stamp.tick >= this.throughputTarget) {
      this.writeControl(CONTROL.tick60, monoMs, Number.NaN, stamp);
      this.disarmThroughput();
    }
  }

  /** Records one `render()` result. `stamp` is the scene's stamp after a presented draw. */
  draw(presented: boolean, stamp: DrawStamp | null): void {
    const row = this.reserve(this.draws);
    if (row < 0) return;
    const column = this.draws.column;
    column.monoMs[row] = performance.now();
    if (presented && stamp) {
      column.outcome[row] = DRAW.presented;
      column.drawSeq[row] = stamp.drawSeq;
      column.epoch[row] = stamp.epoch;
      column.stateRevision[row] = stamp.stateRevision;
      column.tick[row] = stamp.tick;
      column.tagged[row] = stamp.tagged ? 1 : 0;
      return;
    }
    // A presented draw without a stamp breaks the scene contract. Keep it visible.
    column.outcome[row] = presented ? DRAW.unstamped : DRAW.skipped;
    column.drawSeq[row] = Number.NaN;
    column.epoch[row] = Number.NaN;
    column.stateRevision[row] = Number.NaN;
    column.tick[row] = Number.NaN;
    column.tagged[row] = Number.NaN;
  }

  /**
   * Records a command that entered the paint queue.
   * Returns its serial for `inputCommitted` and `inputDiscarded`, or -1 when not recorded.
   */
  inputAccepted(
    inputId: number,
    segment: boolean,
    domTimeStamp: number,
    epoch: number,
    queueDepth: number,
  ): number {
    const row = this.reserve(this.inputs);
    if (row < 0) return -1;
    this.writeInput(row, inputId, segment, domTimeStamp, OUTCOME.queued, Number.NaN);
    const column = this.inputs.column;
    column.epoch[row] = epoch;
    column.acceptedMs[row] = performance.now();
    column.queueDepth[row] = queueDepth;
    return this.serialBase + row;
  }

  /** Records an input that the preview refused before it entered the queue. */
  inputRejected(
    inputId: number,
    segment: boolean,
    domTimeStamp: number,
    reason: InputRejection,
  ): void {
    const row = this.reserve(this.inputs);
    if (row < 0) return;
    this.writeInput(
      row,
      inputId,
      segment,
      domTimeStamp,
      OUTCOME.rejected,
      REASON[reason],
    );
    const column = this.inputs.column;
    column.epoch[row] = Number.NaN;
    column.acceptedMs[row] = Number.NaN;
    column.queueDepth[row] = Number.NaN;
    column.endMs[row] = performance.now();
  }

  /** Marks a queued command as committed at the published state. */
  inputCommitted(serial: number, stamp: StateStamp): void {
    const row = this.queuedRow(serial);
    if (row < 0) return;
    const column = this.inputs.column;
    column.endMs[row] = performance.now();
    column.outcome[row] = OUTCOME.committed;
    column.commitTick[row] = stamp.tick;
    column.commitRevision[row] = stamp.stateRevision;
  }

  /** Marks a queued command that failed to commit. */
  inputFailed(serial: number): void {
    const row = this.queuedRow(serial);
    if (row < 0) return;
    this.inputs.column.endMs[row] = performance.now();
    this.inputs.column.outcome[row] = OUTCOME.rejected;
    this.inputs.column.reason[row] = REASON.commitFailed;
  }

  /** Marks a queued command that left the queue without a commit. */
  inputDiscarded(serial: number, reason: InputDiscard): void {
    const row = this.queuedRow(serial);
    if (row < 0) return;
    this.inputs.column.endMs[row] = performance.now();
    this.inputs.column.outcome[row] = OUTCOME.discarded;
    this.inputs.column.reason[row] = REASON[reason];
  }

  /**
   * Records a control handler. Resume arms the throughput record: the first
   * publication in the same epoch whose completed tick reaches the Resume tick
   * plus 60. Pause, Reset, Hidden and an epoch change disarm it.
   */
  control(
    kind: ControlKind,
    domTimeStamp: number,
    stamp: StateStamp | undefined,
  ): void {
    const monoMs = performance.now();
    if (!this.writeControl(CONTROL[kind], monoMs, domTimeStamp, stamp)) return;
    this.disarmThroughput();
    if (kind !== "resume" || !stamp) return;
    this.throughputEpoch = stamp.epoch;
    this.throughputTarget = stamp.tick + THROUGHPUT_TICKS;
    this.throughputResumeMs = monoMs;
    this.throughputResumeTick = stamp.tick;
  }

  snapshot(): RecorderSnapshot {
    const publications = this.publications.column;
    const draws = this.draws.column;
    const inputs = this.inputs.column;
    const controls = this.controls.column;
    return {
      capacity: this.capacity,
      overflowed: this.overflowed,
      recording: this.recording,
      startedAtMonoMs: this.startedAtMonoMs,
      pointerdowns: this.inputId,
      publications: this.publications.rows((row) => ({
        monoMs: publications.monoMs[row] as number,
        kind: PUBLICATION_KINDS[publications.kind[row] as number] as PublicationKind,
        epoch: publications.epoch[row] as number,
        stateRevision: publications.stateRevision[row] as number,
        tick: publications.tick[row] as number,
        acceptedTimeS: publications.acceptedTimeS[row] as number,
      })),
      draws: this.draws.rows((row) => {
        const tagged = value(draws.tagged, row);
        return {
          monoMs: draws.monoMs[row] as number,
          outcome: DRAW_OUTCOMES[draws.outcome[row] as number] as DrawRecord["outcome"],
          drawSeq: value(draws.drawSeq, row),
          epoch: value(draws.epoch, row),
          stateRevision: value(draws.stateRevision, row),
          tick: value(draws.tick, row),
          tagged: tagged === null ? null : tagged === 1,
        };
      }),
      inputs: this.inputs.rows((row) => {
        const outcome = INPUT_OUTCOMES[
          inputs.outcome[row] as number
        ] as InputRecord["outcome"];
        const committed = outcome === "committed";
        const reason = value(inputs.reason, row);
        return {
          inputId: inputs.inputId[row] as number,
          segment: inputs.segment[row] === 1,
          domTimeStamp: inputs.domTimeStamp[row] as number,
          outcome,
          reason: reason === null ? null : (INPUT_REASONS[reason] ?? null),
          epoch: value(inputs.epoch, row),
          acceptedMs: value(inputs.acceptedMs, row),
          queueDepth: value(inputs.queueDepth, row),
          commitTick: committed ? value(inputs.commitTick, row) : null,
          commitMs: committed ? value(inputs.endMs, row) : null,
          commitRevision: committed ? value(inputs.commitRevision, row) : null,
          endedMs: value(inputs.endMs, row),
        };
      }),
      controls: this.controls.rows((row) => ({
        monoMs: controls.monoMs[row] as number,
        kind: CONTROL_KINDS[controls.kind[row] as number] as ControlRecord["kind"],
        domTimeStamp: value(controls.domTimeStamp, row),
        epoch: value(controls.epoch, row),
        stateRevision: value(controls.stateRevision, row),
        tick: value(controls.tick, row),
        acceptedTimeS: value(controls.acceptedTimeS, row),
        resumeMonoMs: value(controls.resumeMonoMs, row),
        resumeTick: value(controls.resumeTick, row),
      })),
    };
  }

  /** Returns the next free row, or -1 when not recording or full. */
  private reserve(table: Table<string>): number {
    if (!this.recording) return -1;
    if (table.length === this.capacity) {
      this.overflowed = true;
      this.recording = false;
      this.disarmThroughput();
      return -1;
    }
    const row = table.length;
    table.length += 1;
    return row;
  }

  /** Returns the row of a still queued command, or -1. A full recorder stays frozen. */
  private queuedRow(serial: number): number {
    const row = serial - this.serialBase;
    if (this.overflowed || row < 0 || row >= this.inputs.length) return -1;
    return this.inputs.column.outcome[row] === OUTCOME.queued ? row : -1;
  }

  private writeInput(
    row: number,
    inputId: number,
    segment: boolean,
    domTimeStamp: number,
    outcome: number,
    reason: number,
  ): void {
    const column = this.inputs.column;
    column.inputId[row] = inputId;
    column.segment[row] = segment ? 1 : 0;
    column.domTimeStamp[row] = domTimeStamp;
    column.outcome[row] = outcome;
    column.reason[row] = reason;
    column.commitTick[row] = Number.NaN;
    column.commitRevision[row] = Number.NaN;
    column.endMs[row] = Number.NaN;
  }

  private writeControl(
    kind: number,
    monoMs: number,
    domTimeStamp: number,
    stamp: StateStamp | undefined,
  ): boolean {
    const row = this.reserve(this.controls);
    if (row < 0) return false;
    const column = this.controls.column;
    const tick60 = kind === CONTROL.tick60;
    column.monoMs[row] = monoMs;
    column.kind[row] = kind;
    column.domTimeStamp[row] = domTimeStamp;
    column.epoch[row] = stamp?.epoch ?? Number.NaN;
    column.stateRevision[row] = stamp?.stateRevision ?? Number.NaN;
    column.tick[row] = stamp?.tick ?? Number.NaN;
    column.acceptedTimeS[row] = stamp?.acceptedTimeS ?? Number.NaN;
    column.resumeMonoMs[row] = tick60 ? this.throughputResumeMs : Number.NaN;
    column.resumeTick[row] = tick60 ? this.throughputResumeTick : Number.NaN;
    return true;
  }

  private disarmThroughput(): void {
    this.throughputEpoch = Number.NaN;
    this.throughputTarget = Number.NaN;
    this.throughputResumeMs = Number.NaN;
    this.throughputResumeTick = Number.NaN;
  }
}
