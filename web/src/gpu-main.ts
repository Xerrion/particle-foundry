import "./observability/init";

import {
  bindGpuPaintPointer,
  type PaintBrush,
  type PaintPoint,
} from "./app/gpu-paint-pointer";
import {
  type BrowserGpuSceneSession,
  initializeBrowserGpuScene,
} from "./engine-client/wasm";
import { errorReporting } from "./observability/init";
import { qualificationConfig } from "./qualify/config";
import type {
  InputDiscard,
  InputRejection,
  QualificationRecorder,
} from "./qualify/log";
import type { QualificationPage } from "./qualify/page";

interface SceneStatus {
  epoch: number;
  tick: number;
  acceptedTimeS: number;
  remainingOuterS: number;
  stateRevision: number;
  busy: boolean;
  resetPending: boolean;
}

/** One accepted brush input. It waits for a completed outer tick of its epoch. */
interface PaintCommand {
  epoch: number;
  to: PaintPoint;
  from?: PaintPoint;
  brush: PaintBrush;
  /** Qualification input serial, or -1 when the command was not recorded. */
  inputSerial: number;
}

/** Maximum number of paint commands that can wait for the next completed tick. */
const PAINT_QUEUE_LIMIT = 64;

function requiredElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`GPU preview element missing: ${selector}`);
  }
  return element;
}

const canvas = requiredElement<HTMLCanvasElement>("#gpuCanvas");
const pauseButton = requiredElement<HTMLButtonElement>("#gpuPause");
const resetButton = requiredElement<HTMLButtonElement>("#gpuReset");
const stateLight = requiredElement<HTMLSpanElement>("#gpuStateLight");
const statusText = requiredElement<HTMLSpanElement>("#gpuStatus");
const errorText = requiredElement<HTMLParagraphElement>("#gpuError");
const modelTime = requiredElement<HTMLOutputElement>("#gpuModelTime");
const tick = requiredElement<HTMLOutputElement>("#gpuTick");
const epoch = requiredElement<HTMLOutputElement>("#gpuEpoch");
const backend = requiredElement<HTMLOutputElement>("#gpuBackend");
const paintMaterial = requiredElement<HTMLSelectElement>("#gpuPaintMaterial");
const paintRadius = requiredElement<HTMLInputElement>("#gpuPaintRadius");
const paintRadiusValue = requiredElement<HTMLOutputElement>("#gpuPaintRadiusValue");
const paintX = requiredElement<HTMLInputElement>("#gpuPaintX");
const paintY = requiredElement<HTMLInputElement>("#gpuPaintY");
const paintAtButton = requiredElement<HTMLButtonElement>("#gpuPaintAt");
const paintMessage = requiredElement<HTMLParagraphElement>("#gpuPaintMessage");
const probeAtButton = requiredElement<HTMLButtonElement>("#gpuProbeAt");
const probeMessage = requiredElement<HTMLParagraphElement>("#gpuProbeMessage");

let scene: BrowserGpuSceneSession | undefined;
let progress: SceneStatus | undefined;
let running = true;
let activeStep = false;
let activeProbe = false;
let failed = false;
let disposed = false;
let pendingResetEpoch: number | undefined;
let scheduledFrame: number | undefined;
/** Command transport only. The GPU scene owns all committed state. */
const paintQueue: PaintCommand[] = [];
/** Opt-in qualification recorder. Undefined unless the URL has `qualify=1`. */
let qualification: QualificationRecorder | undefined;
let controlInputId: QualificationPage["controlInputId"] | undefined;
/** Page pointerdown ordinal of the current canvas stroke. Zero without qualification. */
let strokeInputId = 0;

function parseStatus(value: string): SceneStatus {
  const parsed: unknown = JSON.parse(value);
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("GPU scene returned an invalid status");
  }
  const status = parsed as Record<string, unknown>;
  const {
    epoch,
    tick,
    acceptedTimeS,
    remainingOuterS,
    stateRevision,
    busy,
    resetPending,
  } = status;
  if (
    typeof epoch !== "number" ||
    !Number.isSafeInteger(epoch) ||
    epoch < 1 ||
    typeof tick !== "number" ||
    !Number.isSafeInteger(tick) ||
    tick < 0 ||
    typeof acceptedTimeS !== "number" ||
    !Number.isFinite(acceptedTimeS) ||
    acceptedTimeS < 0 ||
    typeof remainingOuterS !== "number" ||
    !Number.isFinite(remainingOuterS) ||
    remainingOuterS < 0 ||
    typeof stateRevision !== "number" ||
    !Number.isSafeInteger(stateRevision) ||
    stateRevision < 0 ||
    typeof busy !== "boolean" ||
    typeof resetPending !== "boolean"
  ) {
    throw new Error("GPU scene returned an invalid status");
  }
  return {
    epoch,
    tick,
    acceptedTimeS,
    remainingOuterS,
    stateRevision,
    busy,
    resetPending,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function showError(context: string, error: unknown): void {
  errorReporting.capture(error, "sim", context);
  failed = true;
  running = false;
  const detail = errorMessage(error).trim();
  const period = /[.!?]$/.test(detail) ? "" : ".";
  const recovery = scene
    ? "Reset the scene or reload this page to retry."
    : "Reload this page or return to the sandbox.";
  errorText.textContent = `${context} ${detail}${period} ${recovery}`;
  errorText.hidden = false;
  refreshView();
}

function clearError(): void {
  failed = false;
  errorText.textContent = "";
  errorText.hidden = true;
}

/** Accepts paint input while running or paused. Commits wait for a completed tick. */
function paintAvailable(): boolean {
  return Boolean(
    scene &&
      !disposed &&
      !activeProbe &&
      !failed &&
      !document.hidden &&
      !progress?.resetPending,
  );
}

/** The scene advances while running. After Pause it finishes the open outer tick. */
function stepping(): boolean {
  return running || (progress?.remainingOuterS ?? 0) > 0;
}

function refreshView(): void {
  pauseButton.disabled = !scene || disposed || failed || activeProbe;
  resetButton.disabled = !scene || disposed;
  const paintable = paintAvailable();
  paintAtButton.disabled = !paintable;
  probeAtButton.disabled =
    !scene || disposed || stepping() || activeStep || activeProbe || failed;
  canvas.dataset.paintable = String(paintable);
  if (!paintable) pointerPaint.cancel();
  pauseButton.textContent = running ? "Pause" : "Resume";
  if (progress) {
    modelTime.value = `${progress.acceptedTimeS.toFixed(3)} s`;
    tick.value = String(progress.tick);
    epoch.value = String(progress.epoch);
  }
  if (failed) {
    stateLight.dataset.state = "error";
    statusText.textContent = "GPU preview stopped";
  } else if (!scene) {
    stateLight.dataset.state = "loading";
    statusText.textContent = "Loading GPU scene";
  } else if (progress?.resetPending) {
    stateLight.dataset.state = "resetting";
    statusText.textContent = "Reset waiting for current GPU step";
  } else if (!running && (activeStep || stepping())) {
    stateLight.dataset.state = "paused";
    statusText.textContent = "Pausing after current GPU tick";
  } else if (document.hidden) {
    stateLight.dataset.state = "paused";
    statusText.textContent = "Paused while tab is hidden";
  } else if (running) {
    stateLight.dataset.state = "running";
    statusText.textContent = "Simulating";
  } else {
    stateLight.dataset.state = "paused";
    statusText.textContent = "Paused";
  }
}

/** Draws the scene. The qualification log reads the draw stamp only while it records. */
function renderScene(target: BrowserGpuSceneSession): void {
  try {
    const presented = target.render();
    if (qualification?.recording) {
      qualification.draw(presented, presented ? target.drawStamp() : null);
    }
  } catch (error) {
    qualification?.failure("draw", errorMessage(error));
    throw error;
  }
}

function rejectInput(
  inputId: number,
  segment: boolean,
  timeStamp: number,
  reason: InputRejection,
): void {
  if (qualification?.recording) {
    qualification.inputRejected(inputId, segment, timeStamp, reason);
  }
}

function discardInputs(commands: readonly PaintCommand[], reason: InputDiscard): void {
  if (!qualification) return;
  for (const command of commands) {
    qualification.inputDiscarded(command.inputSerial, reason);
  }
}

/**
 * Commits all waiting paint in input order at a completed outer tick.
 * Commands from an earlier epoch are discarded. A failure discards the rest.
 * The caller renders when `committed` is positive.
 */
function drainPaintQueue(): { committed: number; rejected: boolean } {
  const currentScene = scene;
  // Commit only when the idle owner sits at a completed outer tick.
  if (
    !currentScene ||
    !progress ||
    paintQueue.length === 0 ||
    disposed ||
    failed ||
    activeStep ||
    activeProbe ||
    progress.busy ||
    progress.resetPending ||
    progress.remainingOuterS !== 0
  ) {
    return { committed: 0, rejected: false };
  }
  const epoch = progress.epoch;
  let last: PaintCommand | undefined;
  let committed = 0;
  const commands = paintQueue.splice(0);
  for (const [index, command] of commands.entries()) {
    if (command.epoch !== epoch) {
      qualification?.inputDiscarded(command.inputSerial, "epoch");
      continue;
    }
    try {
      const { to, from, brush } = command;
      const status = from
        ? currentScene.paintStroke(
            from.x,
            from.y,
            to.x,
            to.y,
            brush.radius,
            brush.material,
          )
        : currentScene.paint(to.x, to.y, brush.radius, brush.material);
      progress = parseStatus(status);
      if (qualification) {
        if (qualification.recording) qualification.publication("paint", progress);
        qualification.inputCommitted(command.inputSerial, progress);
      }
      last = command;
      committed += 1;
    } catch (error) {
      qualification?.inputFailed(command.inputSerial);
      discardInputs(commands.slice(index + 1), "failure");
      paintMessage.textContent = `Paint command failed: ${errorMessage(error)}`;
      pointerPaint.cancel();
      return { committed, rejected: true };
    }
  }
  if (last) {
    const { to, brush } = last;
    paintX.value = String(to.x);
    paintY.value = String(to.y);
    paintMessage.textContent = `${brush.material === "water" ? "Water" : "Air"} brush accepted at cell ${to.x}, ${to.y}. Fixed walls stay unchanged.`;
  }
  return { committed, rejected: false };
}

/** Commits waiting paint now when the paused scene is idle at a completed tick. */
function commitPausedPaint(): boolean {
  if (running) return true;
  const { committed, rejected } = drainPaintQueue();
  if (committed > 0) {
    if (scene) renderScene(scene);
    refreshView();
  }
  return !rejected;
}

/** Queues one command for the current epoch. A full queue rejects it visibly. */
function submitPaint(
  to: PaintPoint,
  brush: PaintBrush,
  timeStamp: number,
  inputId: number,
  from?: PaintPoint,
): boolean {
  const segment = from !== undefined;
  if (!progress) {
    rejectInput(inputId, segment, timeStamp, "unavailable");
    return false;
  }
  if (paintQueue.length >= PAINT_QUEUE_LIMIT) {
    paintMessage.textContent = `Paint at cell ${to.x}, ${to.y} rejected. ${PAINT_QUEUE_LIMIT} commands already wait for the next GPU tick.`;
    rejectInput(inputId, segment, timeStamp, "queueFull");
    return false;
  }
  const inputSerial = qualification?.recording
    ? qualification.inputAccepted(
        inputId,
        segment,
        timeStamp,
        progress.epoch,
        paintQueue.length + 1,
        {
          x: to.x,
          y: to.y,
          from,
          radius: brush.radius,
          material: brush.material,
        },
      )
    : -1;
  paintQueue.push({
    epoch: progress.epoch,
    to,
    from,
    brush,
    inputSerial,
  });
  return commitPausedPaint();
}

/** Paints one cell. `inputId` is the page pointerdown ordinal, or 0 for other inputs. */
function paintCell(
  x: number,
  y: number,
  timeStamp: number,
  inputId: number,
): PaintBrush | undefined {
  if (!paintAvailable()) {
    paintMessage.textContent = failed
      ? "Reset the scene before painting again."
      : "Wait for the current GPU operation before painting.";
    rejectInput(inputId, false, timeStamp, "unavailable");
    return;
  }
  const material = paintMaterial.value;
  if (material !== "water" && material !== "air") {
    paintMessage.textContent = "Select water or air.";
    rejectInput(inputId, false, timeStamp, "material");
    return;
  }
  const brush: PaintBrush = { radius: Number(paintRadius.value), material };
  return submitPaint({ x, y }, brush, timeStamp, inputId) ? brush : undefined;
}

async function probeCell(x: number, y: number): Promise<void> {
  const currentScene = scene;
  if (!currentScene || disposed) return;
  if (stepping() || activeStep || activeProbe || failed) {
    probeMessage.textContent =
      "Pause and wait for the current GPU operation before inspecting.";
    return;
  }
  activeProbe = true;
  probeMessage.textContent = "Reading one cell from the GPU…";
  refreshView();
  try {
    const sample = JSON.parse(await currentScene.probe(x, y)) as {
      x: number;
      y: number;
      liquidMassKg: number;
      carrierMassKg: number;
      fixedWall: boolean;
      epoch: number;
      stateRevision: number;
    };
    const settled = parseStatus(currentScene.status_json());
    progress = settled;
    if (qualification?.recording) qualification.publication("probe", settled);
    if (
      sample.epoch !== settled.epoch ||
      sample.stateRevision !== settled.stateRevision
    ) {
      probeMessage.textContent = "Cell reading became stale. Inspect it again.";
    } else if (sample.fixedWall) {
      probeMessage.textContent = `Cell ${sample.x}, ${sample.y}: fixed wall.`;
    } else {
      probeMessage.textContent = `Cell ${sample.x}, ${sample.y}: water ${sample.liquidMassKg.toExponential(3)} kg; air ${sample.carrierMassKg.toExponential(3)} kg. Tick ${settled.tick}.`;
    }
  } catch (error) {
    probeMessage.textContent = String(error).includes("reset during probe")
      ? "Cell reading canceled by reset."
      : `Cell reading failed: ${errorMessage(error)}`;
  } finally {
    activeProbe = false;
    if (!disposed && scene === currentScene) {
      const previousEpoch = progress?.epoch;
      progress = parseStatus(currentScene.status_json());
      if (qualification?.recording) qualification.publication("probe", progress);
      if (progress.epoch !== previousEpoch) {
        pendingResetEpoch = undefined;
        renderScene(currentScene);
      }
      refreshView();
    }
  }
}

function scheduleStep(): void {
  if (
    !scene ||
    !stepping() ||
    failed ||
    disposed ||
    document.hidden ||
    activeStep ||
    activeProbe ||
    scheduledFrame !== undefined
  ) {
    return;
  }
  scheduledFrame = requestAnimationFrame(() => {
    scheduledFrame = undefined;
    void advanceOnce();
  });
}

async function advanceOnce(): Promise<void> {
  const currentScene = scene;
  if (
    !currentScene ||
    !stepping() ||
    failed ||
    disposed ||
    document.hidden ||
    activeStep
  ) {
    return;
  }
  activeStep = true;
  let stepError: unknown;
  let stepFailed = false;
  try {
    await currentScene.advance(8);
  } catch (error) {
    stepFailed = true;
    stepError = error;
  }
  activeStep = false;
  if (disposed) {
    return;
  }

  const resetEpoch = pendingResetEpoch;
  try {
    progress = parseStatus(currentScene.status_json());
    if (
      resetEpoch !== undefined &&
      (progress.resetPending || progress.epoch <= resetEpoch)
    ) {
      throw new Error(`Scene reset did not complete. ${errorMessage(stepError)}`);
    }
  } catch (error) {
    qualification?.failure("step", errorMessage(error));
    showError("GPU preview failed.", error);
    return;
  }
  pendingResetEpoch = undefined;
  if (stepFailed) {
    const detail = errorMessage(stepError);
    if (
      resetEpoch === undefined ||
      detail !== "GPU browser scene reset during advance"
    ) {
      qualification?.failure("step", detail);
      showError("GPU step failed.", stepError);
      return;
    }
  }

  try {
    qualification?.publication(
      resetEpoch === undefined ? "advance" : "reset",
      progress,
    );
    drainPaintQueue();
    renderScene(currentScene);
    refreshView();
    scheduleStep();
  } catch (error) {
    showError("GPU preview failed.", error);
  }
}

pauseButton.addEventListener("click", (event) => {
  running = !running;
  if (qualification) {
    const kind = running ? "resume" : "pause";
    qualification.control(kind, event.timeStamp, progress, controlInputId?.(event));
    if (qualification.recording && progress) qualification.publication(kind, progress);
  }
  if (running) {
    clearError();
  } else {
    commitPausedPaint();
  }
  refreshView();
  scheduleStep();
});

paintRadius.addEventListener("input", () => {
  paintRadiusValue.value = `${paintRadius.value} cells`;
});

const pointerPaint = bindGpuPaintPointer(canvas, {
  available: paintAvailable,
  begin: ({ x, y }, timeStamp) => {
    strokeInputId = qualification?.inputId ?? 0;
    return paintCell(x, y, timeStamp, strokeInputId);
  },
  segment: (from, to, brush, timeStamp) =>
    submitPaint(to, brush, timeStamp, strokeInputId, from),
  refused: (timeStamp, reason) =>
    rejectInput(qualification?.inputId ?? 0, false, timeStamp, reason),
});

paintAtButton.addEventListener("click", (event) => {
  if (!paintX.reportValidity() || !paintY.reportValidity()) {
    return;
  }
  paintCell(Number(paintX.value), Number(paintY.value), event.timeStamp, 0);
});

probeAtButton.addEventListener("click", () => {
  if (!paintX.reportValidity() || !paintY.reportValidity()) return;
  void probeCell(Number(paintX.value), Number(paintY.value));
});

document.addEventListener("visibilitychange", (event) => {
  if (!document.hidden) {
    refreshView();
    scheduleStep();
    return;
  }
  qualification?.control("hidden", event.timeStamp, progress);
  running = false;
  if (scheduledFrame !== undefined) {
    cancelAnimationFrame(scheduledFrame);
    scheduledFrame = undefined;
  }
  commitPausedPaint();
  refreshView();
});

resetButton.addEventListener("click", (event) => {
  qualification?.control("reset", event.timeStamp, progress, controlInputId?.(event));
  pointerPaint.cancel();
  discardInputs(paintQueue, "reset");
  paintQueue.length = 0;
  if (!scene) {
    return;
  }
  const previousEpoch = progress?.epoch;
  clearError();
  try {
    progress = parseStatus(scene.reset());
    qualification?.publication("reset", progress);
    pendingResetEpoch = progress.resetPending ? previousEpoch : undefined;
    if (!progress.resetPending) {
      renderScene(scene);
    }
    paintMessage.textContent = "Click or drag on the canvas to paint.";
    refreshView();
    scheduleStep();
  } catch (error) {
    showError("GPU reset failed.", error);
  }
});

window.addEventListener("pagehide", () => {
  if (disposed) return;
  pointerPaint.cancel();
  disposed = true;
  if (scheduledFrame !== undefined) {
    cancelAnimationFrame(scheduledFrame);
  }
  scene?.dispose();
  scene?.free();
});

window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});

async function start(): Promise<void> {
  try {
    const config = qualificationConfig(location.search);
    // The recorder is a separate chunk. The default page never loads it.
    const qualificationPage =
      config &&
      (await import("./qualify/page")).installQualification(config, canvas, [
        pauseButton,
        resetButton,
      ]);
    qualification = qualificationPage?.recorder;
    controlInputId = qualificationPage?.controlInputId;
    const initialized = await initializeBrowserGpuScene(canvas);
    if (disposed) {
      initialized.dispose();
      initialized.free();
      return;
    }
    scene = initialized;
    qualificationPage?.attach(scene);
    backend.value = scene.backend();
    progress = parseStatus(scene.status_json());
    if (qualification?.recording) qualification.publication("start", progress);
    if (document.hidden) running = false;
    renderScene(scene);
    refreshView();
    scheduleStep();
  } catch (error) {
    showError("Could not start the GPU preview.", error);
  }
}

void start();
