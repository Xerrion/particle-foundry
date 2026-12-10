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
  /** DOM event time of the input that produced this command. */
  timeStamp: number;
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
let revision = 0;
let pendingResetEpoch: number | undefined;
let scheduledFrame: number | undefined;
/** Command transport only. The GPU scene owns all committed state. */
const paintQueue: PaintCommand[] = [];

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
  for (const command of paintQueue.splice(0)) {
    if (command.epoch !== epoch) continue;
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
      last = command;
      committed += 1;
    } catch (error) {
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
    scene?.render();
    refreshView();
  }
  return !rejected;
}

/** Queues one command for the current epoch. A full queue rejects it visibly. */
function submitPaint(
  to: PaintPoint,
  brush: PaintBrush,
  timeStamp: number,
  from?: PaintPoint,
): boolean {
  if (!progress) return false;
  if (paintQueue.length >= PAINT_QUEUE_LIMIT) {
    paintMessage.textContent = `Paint at cell ${to.x}, ${to.y} rejected. ${PAINT_QUEUE_LIMIT} commands already wait for the next GPU tick.`;
    return false;
  }
  paintQueue.push({ epoch: progress.epoch, to, from, brush, timeStamp });
  return commitPausedPaint();
}

function paintCell(x: number, y: number, timeStamp: number): PaintBrush | undefined {
  if (!paintAvailable()) {
    paintMessage.textContent = failed
      ? "Reset the scene before painting again."
      : "Wait for the current GPU operation before painting.";
    return;
  }
  const material = paintMaterial.value;
  if (material !== "water" && material !== "air") {
    paintMessage.textContent = "Select water or air.";
    return;
  }
  const brush: PaintBrush = { radius: Number(paintRadius.value), material };
  return submitPaint({ x, y }, brush, timeStamp) ? brush : undefined;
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
      if (progress.epoch !== previousEpoch) {
        pendingResetEpoch = undefined;
        currentScene.render();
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
  const stepRevision = revision;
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

  try {
    progress = parseStatus(currentScene.status_json());
    if (pendingResetEpoch !== undefined) {
      if (progress.resetPending || progress.epoch <= pendingResetEpoch) {
        throw new Error(`Scene reset did not complete. ${errorMessage(stepError)}`);
      }
      pendingResetEpoch = undefined;
    }
    if (stepFailed && stepRevision === revision) {
      showError("GPU step failed.", stepError);
      return;
    }
    drainPaintQueue();
    currentScene.render();
    refreshView();
    scheduleStep();
  } catch (error) {
    showError("GPU preview failed.", error);
  }
}

pauseButton.addEventListener("click", () => {
  running = !running;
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
  begin: ({ x, y }, timeStamp) => paintCell(x, y, timeStamp),
  segment: (from, to, brush, timeStamp) => submitPaint(to, brush, timeStamp, from),
});

paintAtButton.addEventListener("click", (event) => {
  if (!paintX.reportValidity() || !paintY.reportValidity()) {
    return;
  }
  paintCell(Number(paintX.value), Number(paintY.value), event.timeStamp);
});

probeAtButton.addEventListener("click", () => {
  if (!paintX.reportValidity() || !paintY.reportValidity()) return;
  void probeCell(Number(paintX.value), Number(paintY.value));
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    refreshView();
    scheduleStep();
    return;
  }
  running = false;
  if (scheduledFrame !== undefined) {
    cancelAnimationFrame(scheduledFrame);
    scheduledFrame = undefined;
  }
  commitPausedPaint();
  refreshView();
});

resetButton.addEventListener("click", () => {
  pointerPaint.cancel();
  paintQueue.length = 0;
  if (!scene) {
    return;
  }
  revision += 1;
  const previousEpoch = progress?.epoch;
  clearError();
  try {
    progress = parseStatus(scene.reset());
    pendingResetEpoch = progress.resetPending ? previousEpoch : undefined;
    if (!progress.resetPending) {
      scene.render();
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
    const initialized = await initializeBrowserGpuScene(canvas);
    if (disposed) {
      initialized.dispose();
      initialized.free();
      return;
    }
    scene = initialized;
    backend.value = scene.backend();
    progress = parseStatus(scene.status_json());
    if (document.hidden) running = false;
    scene.render();
    refreshView();
    scheduleStep();
  } catch (error) {
    showError("Could not start the GPU preview.", error);
  }
}

void start();
