import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { Window } from "happy-dom";
import type { BrowserGpuSceneSession, DrawStamp } from "../../src/engine-client/wasm";
import { QualificationRecorder } from "../../src/qualify/log";
import type { QualificationApi, QualificationSnapshot } from "../../src/qualify/page";

const dom = new Window({
  url: "http://localhost/gpu.html?qualify=1&tag=1&log=1",
});
const previousGlobals = new Map<PropertyKey, PropertyDescriptor | undefined>();

function installGlobal(key: PropertyKey, value: unknown): void {
  previousGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  Object.defineProperty(globalThis, key, {
    configurable: true,
    writable: true,
    value,
  });
}

let sceneEpoch = 1;
let sceneTick = 0;
let remainingOuterS = 0;
let stateRevision = 0;
let resetPending = false;
let stepInFlight = false;
let tagOn = false;
let drawSeq = 0;
let lastStamp: DrawStamp | null = null;
let skipNextDraw = false;
let drawStampCalls = 0;
const tagCalls: boolean[] = [];
let frameCallback: FrameRequestCallback | undefined;
let settleStep: ((remaining: number) => void) | undefined;

function status(): string {
  return JSON.stringify({
    epoch: sceneEpoch,
    tick: sceneTick,
    acceptedTimeS: sceneTick / 60,
    remainingOuterS,
    stateRevision,
    busy: stepInFlight,
    resetPending,
  });
}

function startEpoch(): void {
  sceneEpoch++;
  sceneTick = 0;
  remainingOuterS = 0;
  stateRevision = 0;
}

function requireIdleTickBoundary(): void {
  if (stepInFlight) throw new Error("GPU browser scene busy");
  if (remainingOuterS !== 0) throw new Error("GPU paint needs a completed outer tick");
}

// Mirrors the wrapper contract: drawSeq counts presented draws across epochs.
const scene: BrowserGpuSceneSession = {
  backend: () => "BrowserWebGpu",
  adapter_info_json: () => '{"name":"test adapter"}',
  status_json: status,
  enable_pressure_diagnostics: () => {},
  disable_pressure_diagnostics: () => {},
  take_pressure_diagnostics_json: () => "{}",
  render: () => {
    if (skipNextDraw) {
      skipNextDraw = false;
      lastStamp = null;
      return false;
    }
    drawSeq++;
    lastStamp = {
      drawSeq,
      epoch: sceneEpoch,
      stateRevision,
      tick: sceneTick,
      tagged: tagOn,
    };
    return true;
  },
  setOpticalTag: (enabled) => {
    tagCalls.push(enabled);
    tagOn = enabled;
  },
  drawStamp: () => {
    drawStampCalls++;
    return lastStamp;
  },
  resize: () => {},
  advance: () => {
    stepInFlight = true;
    const { promise, resolve, reject } = Promise.withResolvers<string>();
    settleStep = (remaining) => {
      stepInFlight = false;
      if (resetPending) {
        resetPending = false;
        startEpoch();
        reject(new Error("GPU browser scene reset during advance"));
        return;
      }
      stateRevision++;
      remainingOuterS = remaining;
      if (remaining === 0) sceneTick++;
      resolve(status());
    };
    return promise;
  },
  paint: () => {
    requireIdleTickBoundary();
    stateRevision++;
    return status();
  },
  paintStroke: () => {
    requireIdleTickBoundary();
    stateRevision++;
    return status();
  },
  probe: async () => {
    throw new Error("The qualification test does not probe");
  },
  checkpoint_prototype: async () => new Uint8Array(),
  reset: () => {
    if (stepInFlight) resetPending = true;
    else startEpoch();
    return status();
  },
  dispose: () => {},
  free: () => {},
};

function element<T extends Element>(selector: string): T {
  const match = dom.document.querySelector(selector);
  if (!match) throw new Error(`GPU page fixture is missing: ${selector}`);
  return match as unknown as T;
}

function pointer(name: string, x: number, y: number): void {
  element<HTMLCanvasElement>("#gpuCanvas").dispatchEvent(
    new dom.PointerEvent(name, {
      clientX: x,
      clientY: y,
      pointerId: 1,
      isPrimary: true,
      button: 0,
      buttons: name === "pointerup" ? 0 : 1,
      bubbles: true,
    }) as unknown as PointerEvent,
  );
}

function click(x: number, y: number): void {
  pointer("pointerdown", x, y);
  pointer("pointerup", x, y);
}

function api(): QualificationApi {
  const installed: unknown = Reflect.get(dom, "gpuQualification");
  if (typeof installed !== "object" || installed === null) {
    throw new Error("The qualification page did not install window.gpuQualification");
  }
  // The page installs this object with the declared API.
  return installed as QualificationApi;
}

function snapshot(): QualificationSnapshot {
  return api().snapshot();
}

/** Pauses, resets to a fresh epoch and clears the log. */
function prepare(): void {
  const pause = element<HTMLButtonElement>("#gpuPause");
  if (pause.textContent === "Pause") pause.click();
  element<HTMLButtonElement>("#gpuReset").click();
  api().clear();
}

function resume(): void {
  element<HTMLButtonElement>("#gpuPause").click();
}

/** Runs the scheduled frame and settles its batch. Zero remaining time completes a tick. */
async function step(remaining = 0): Promise<void> {
  frameCallback?.(0);
  expect(stepInFlight).toBe(true);
  settleStep?.(remaining);
  await Bun.sleep(0);
}

beforeAll(async () => {
  dom.document.write(await Bun.file(new URL("../../gpu.html", import.meta.url)).text());
  const canvas = element<HTMLCanvasElement>("#gpuCanvas");
  canvas.getBoundingClientRect = () =>
    new dom.DOMRect(0, 0, 480, 270) as unknown as DOMRect;
  const capturedPointers = new Set<number>();
  canvas.setPointerCapture = (id) => {
    capturedPointers.add(id);
  };
  canvas.hasPointerCapture = (id) => capturedPointers.has(id);
  canvas.releasePointerCapture = (id) => {
    capturedPointers.delete(id);
  };
  for (const [key, value] of Object.entries({
    window: dom,
    document: dom.document,
    location: dom.location,
    navigator: dom.navigator,
    requestAnimationFrame: (callback: FrameRequestCallback): number => {
      frameCallback = callback;
      return 1;
    },
    cancelAnimationFrame: (_handle: number): void => {},
  })) {
    installGlobal(key, value);
  }
  mock.module("../../src/engine-client/wasm", () => ({
    initializeBrowserGpuScene: async () => scene,
  }));
  // gpu-main.test.ts replaces the page module with a sentinel. Restore the real one.
  // Query suffixes load separate module instances; variables keep them out of typecheck.
  const realPageUrl = "../../src/qualify/page.ts?real";
  const realPage = await import(realPageUrl);
  mock.module("../../src/qualify/page", () => realPage);
  const qualifiedEntryUrl = "../../src/gpu-main.ts?qualify";
  await import(qualifiedEntryUrl);
  await Bun.sleep(0);
});

afterAll(() => {
  mock.restore();
  for (const [key, descriptor] of previousGlobals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
  dom.close();
});

test("URL switches start tag and logging, and each switches alone", () => {
  expect(tagCalls).toEqual([true]);
  const first = snapshot();
  expect(first.tag).toBe(true);
  expect(first.recording).toBe(true);
  expect(first.scene).toEqual({
    backend: "BrowserWebGpu",
    adapter: { name: "test adapter" },
  });
  expect(first.publications[0]).toMatchObject({
    kind: "start",
    epoch: 1,
    tick: 0,
  });
  expect(first.draws[0]).toMatchObject({
    outcome: "presented",
    drawSeq: 1,
    epoch: 1,
    tagged: true,
  });
  expect(JSON.parse(JSON.stringify(first))).toEqual(first);

  api().setLogging(false);
  const stampReads = drawStampCalls;
  prepare();
  expect(drawStampCalls).toBe(stampReads);
  expect(snapshot().draws).toHaveLength(0);
  expect(tagCalls).toEqual([true]);

  api().setTag(false);
  api().setLogging(true);
  element<HTMLButtonElement>("#gpuReset").click();
  expect(tagCalls).toEqual([true, false]);
  const second = snapshot();
  expect(second.tag).toBe(false);
  expect(second.draws).toEqual([expect.objectContaining({ tagged: false })]);
});

test("a paint input commits at the next completed tick and a refused one is rejected", async () => {
  prepare();
  const epoch = sceneEpoch;
  resume();
  frameCallback?.(0);
  const firstId = snapshot().pointerdowns + 1;
  click(100, 80);
  const queued = snapshot().inputs;
  expect(queued).toEqual([
    expect.objectContaining({
      inputId: firstId,
      segment: false,
      outcome: "queued",
      epoch,
      queueDepth: 1,
      commitTick: null,
    }),
  ]);
  settleStep?.(0);
  await Bun.sleep(0);

  const [committed] = snapshot().inputs;
  expect(committed).toMatchObject({
    inputId: firstId,
    outcome: "committed",
    commitTick: 1,
    commitRevision: stateRevision,
  });
  expect(committed?.commitMs).toBeGreaterThanOrEqual(committed?.acceptedMs ?? Infinity);
  expect(snapshot().publications).toContainEqual(
    expect.objectContaining({ kind: "paint", epoch, tick: 1 }),
  );

  Object.defineProperty(dom.document, "hidden", {
    configurable: true,
    value: true,
  });
  dom.document.dispatchEvent(new dom.Event("visibilitychange"));
  click(150, 80);
  Object.defineProperty(dom.document, "hidden", {
    configurable: true,
    value: false,
  });
  const log = snapshot();
  expect(log.controls.map((control) => control.kind)).toContain("hidden");
  expect(log.inputs[1]).toMatchObject({
    inputId: firstId + 1,
    outcome: "rejected",
    reason: "unavailable",
    acceptedMs: null,
    commitTick: null,
  });
});

test("reset starts a new epoch, keeps draw numbers rising and never commits old input", async () => {
  prepare();
  const oldEpoch = sceneEpoch;
  resume();
  frameCallback?.(0);
  const strokeId = snapshot().pointerdowns + 1;
  pointer("pointerdown", 100, 80);
  pointer("pointermove", 150, 80);
  element<HTMLButtonElement>("#gpuReset").click();
  expect(resetPending).toBe(true);
  click(120, 80);
  settleStep?.(0);
  await Bun.sleep(0);
  const newEpoch = sceneEpoch;
  expect(newEpoch).toBe(oldEpoch + 1);

  skipNextDraw = true;
  await step();
  click(200, 80);
  await step();
  element<HTMLButtonElement>("#gpuPause").click();

  const log = snapshot();
  const strokeInputs = log.inputs.filter((input) => input.inputId === strokeId);
  expect(
    strokeInputs.map((input) => [input.segment, input.outcome, input.reason]),
  ).toEqual([
    [false, "discarded", "reset"],
    [true, "discarded", "reset"],
  ]);
  expect(log.inputs.find((input) => input.inputId === strokeId + 1)).toMatchObject({
    outcome: "rejected",
    reason: "unavailable",
  });
  expect(log.inputs.find((input) => input.inputId === strokeId + 2)).toMatchObject({
    outcome: "committed",
    epoch: newEpoch,
  });
  expect(
    log.inputs.filter(
      (input) => input.epoch === oldEpoch && input.outcome === "committed",
    ),
  ).toEqual([]);

  const resetAt = log.controls.find((control) => control.kind === "reset")?.monoMs ?? 0;
  const afterReset = log.publications.filter((entry) => entry.monoMs >= resetAt);
  expect(afterReset.map((entry) => entry.epoch)).toContain(newEpoch);
  expect(afterReset.find((entry) => entry.epoch === newEpoch)?.tick).toBe(0);

  expect(log.draws.some((draw) => draw.outcome === "skipped")).toBe(true);
  const sequence = log.draws.flatMap((draw) =>
    draw.drawSeq === null ? [] : [draw.drawSeq],
  );
  expect(sequence.length).toBeGreaterThan(1);
  for (const [index, value] of sequence.entries()) {
    if (index > 0) expect(value).toBeGreaterThan(sequence[index - 1] as number);
  }
  expect(log.draws.at(-1)).toMatchObject({
    outcome: "presented",
    epoch: newEpoch,
  });
});

test("the 60-tick throughput record appears once per Resume", async () => {
  prepare();
  const epoch = sceneEpoch;
  resume();
  for (let tick = 1; tick <= 75; tick++) await step();
  let records = snapshot().controls.filter((control) => control.kind === "tick60");
  expect(records).toEqual([
    expect.objectContaining({
      epoch,
      tick: 60,
      resumeTick: 0,
      domTimeStamp: null,
    }),
  ]);
  const resumedAt = snapshot().controls.find((control) => control.kind === "resume");
  expect(records[0]?.resumeMonoMs).toBe(resumedAt?.monoMs ?? Number.NaN);

  element<HTMLButtonElement>("#gpuPause").click();
  resume();
  for (let tick = 1; tick <= 61; tick++) await step();
  element<HTMLButtonElement>("#gpuPause").click();
  records = snapshot().controls.filter((control) => control.kind === "tick60");
  expect(records.map((record) => [record.resumeTick, record.tick])).toEqual([
    [0, 60],
    [75, 135],
  ]);
});

test("a full recorder stops writing and stays frozen until clear", () => {
  const recorder = new QualificationRecorder(2, true);
  const stamp = { epoch: 1, tick: 0, stateRevision: 0, acceptedTimeS: 0 };
  const serial = recorder.inputAccepted(1, false, 10, 1, 1);
  recorder.publication("start", stamp);
  recorder.publication("advance", { ...stamp, tick: 1 });
  expect(recorder.overflowed).toBe(false);

  recorder.publication("advance", { ...stamp, tick: 2 });
  recorder.draw(true, {
    drawSeq: 1,
    epoch: 1,
    stateRevision: 0,
    tick: 2,
    tagged: false,
  });
  recorder.inputCommitted(serial, { ...stamp, tick: 2 });
  const full = recorder.snapshot();
  expect(full.overflowed).toBe(true);
  expect(full.recording).toBe(false);
  expect(full.publications.map((entry) => entry.tick)).toEqual([0, 1]);
  expect(full.draws).toEqual([]);
  expect(full.inputs[0]?.outcome).toBe("queued");
  expect(() => recorder.setRecording(true)).toThrow("clear()");

  recorder.clear();
  recorder.setRecording(true);
  const next = recorder.inputAccepted(2, false, 20, 1, 1);
  recorder.inputCommitted(serial, { ...stamp, tick: 3 });
  expect(recorder.snapshot().inputs).toEqual([
    expect.objectContaining({ inputId: 2, outcome: "queued" }),
  ]);
  recorder.inputCommitted(next, { ...stamp, tick: 4 });
  expect(recorder.snapshot()).toMatchObject({
    overflowed: false,
    inputs: [{ inputId: 2, outcome: "committed", commitTick: 4 }],
  });
});
