import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { Window } from "happy-dom";
import type { BrowserGpuSceneSession } from "../../src/engine-client/wasm";

const dom = new Window({ url: "http://localhost/gpu.html" });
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
let probeInFlight = false;
let stepInFlight = false;
let rejectProbe: ((reason: Error) => void) | undefined;
let renderCalls = 0;
let disposeCalls = 0;
let freeCalls = 0;
let reloadCalls = 0;
let opticalTagCalls = 0;
let drawStampCalls = 0;
let qualificationLoads = 0;
let qualificationInstalls = 0;
let qualificationLoadsBeforePage = 0;
let frameCallback: FrameRequestCallback | undefined;
let settleStep: ((remaining: number) => void) | undefined;
let rejectStep: ((reason: Error) => void) | undefined;
const paintCalls: Parameters<BrowserGpuSceneSession["paint"]>[] = [];
const strokeCalls: Parameters<BrowserGpuSceneSession["paintStroke"]>[] = [];

function status(): string {
  return JSON.stringify({
    epoch: sceneEpoch,
    tick: sceneTick,
    acceptedTimeS: sceneTick / 60,
    remainingOuterS,
    stateRevision,
    busy: probeInFlight || stepInFlight,
    resetPending,
  });
}

function startEpoch(): void {
  sceneEpoch++;
  sceneTick = 0;
  remainingOuterS = 0;
  stateRevision = 0;
}

// Mirrors the Rust owner: paint needs an idle owner at a completed outer tick.
function requireIdleTickBoundary(): void {
  if (probeInFlight || stepInFlight) throw new Error("GPU browser scene busy");
  if (remainingOuterS !== 0) throw new Error("GPU paint needs a completed outer tick");
}

const scene: BrowserGpuSceneSession = {
  backend: () => "BrowserWebGpu",
  adapter_info_json: () => "{}",
  status_json: status,
  enable_pressure_diagnostics: () => {},
  disable_pressure_diagnostics: () => {},
  take_pressure_diagnostics_json: () => "{}",
  render: () => {
    renderCalls++;
    return true;
  },
  setOpticalTag: () => {
    opticalTagCalls++;
  },
  drawStamp: () => {
    drawStampCalls++;
    return null;
  },
  resize: () => {},
  advance: () => {
    stepInFlight = true;
    return new Promise<string>((resolve, reject) => {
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
      rejectStep = (reason) => {
        stepInFlight = false;
        reject(reason);
      };
    });
  },
  paint: (...args) => {
    requireIdleTickBoundary();
    paintCalls.push(args);
    stateRevision++;
    return status();
  },
  paintStroke: (...args) => {
    requireIdleTickBoundary();
    strokeCalls.push(args);
    stateRevision++;
    return status();
  },
  probe: () => {
    probeInFlight = true;
    return new Promise<string>((_resolve, reject) => {
      rejectProbe = reject;
    });
  },
  checkpoint_prototype: async () => new Uint8Array(),
  reset: () => {
    if (probeInFlight || stepInFlight) resetPending = true;
    else startEpoch();
    return status();
  },
  dispose: () => {
    disposeCalls++;
  },
  free: () => {
    freeCalls++;
  },
};

function element<T extends Element>(selector: string): T {
  const match = dom.document.querySelector(selector);
  if (!match) throw new Error(`GPU page fixture is missing: ${selector}`);
  return match as unknown as T;
}

function transition(name: string, persisted: boolean) {
  const event = new dom.Event(name);
  Object.defineProperty(event, "persisted", { value: persisted });
  return event;
}

function pointer(
  name: string,
  x: number,
  y: number,
  pointerId = 1,
  isPrimary = true,
): void {
  element<HTMLCanvasElement>("#gpuCanvas").dispatchEvent(
    new dom.PointerEvent(name, {
      clientX: x,
      clientY: y,
      pointerId,
      isPrimary,
      button: 0,
      buttons: name === "pointerup" ? 0 : 1,
    }) as unknown as PointerEvent,
  );
}

function preparePainting(): void {
  const pause = element<HTMLButtonElement>("#gpuPause");
  if (pause.textContent === "Pause") pause.click();
  element<HTMLButtonElement>("#gpuReset").click();
  element<HTMLSelectElement>("#gpuPaintMaterial").value = "water";
  element<HTMLInputElement>("#gpuPaintRadius").value = "4";
  paintCalls.length = 0;
  strokeCalls.length = 0;
}

/** Resumes the paused page and starts one advance batch. */
function resumeAndStep(): void {
  element<HTMLButtonElement>("#gpuPause").click();
  frameCallback?.(0);
  expect(stepInFlight).toBe(true);
}

/** Settles the batch in flight. Zero remaining time completes the outer tick. */
async function finishStep(remaining: number): Promise<void> {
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
    requestAnimationFrame: (callback: FrameRequestCallback): number => {
      frameCallback = callback;
      return 1;
    },
    cancelAnimationFrame: (_handle: number): void => {},
  })) {
    installGlobal(key, value);
  }
  Object.defineProperty(dom.location, "reload", {
    configurable: true,
    value: () => {
      reloadCalls++;
    },
  });
  mock.module("../../src/engine-client/wasm", () => ({
    initializeBrowserGpuScene: async () => scene,
  }));
  // Another test file can load the real module first. Bun then runs this factory
  // at registration, so the import check compares against this baseline.
  mock.module("../../src/qualify/page", () => {
    qualificationLoads++;
    return {
      installQualification: () => {
        qualificationInstalls++;
        throw new Error("The default GPU page must not install qualification");
      },
    };
  });
  qualificationLoadsBeforePage = qualificationLoads;
  await import("../../src/gpu-main");
  await Bun.sleep(0);
});

afterAll(() => {
  mock.restore();
  Reflect.deleteProperty(dom.location, "reload");
  for (const [key, descriptor] of previousGlobals) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
  dom.close();
});

test("redraws a paused scene after reset cancels an active probe", async () => {
  expect(renderCalls).toBe(1);
  element<HTMLButtonElement>("#gpuPause").click();
  element<HTMLButtonElement>("#gpuProbeAt").click();
  expect(probeInFlight).toBe(true);
  element<HTMLButtonElement>("#gpuReset").click();
  expect(resetPending).toBe(true);
  expect(renderCalls).toBe(1);

  probeInFlight = false;
  resetPending = false;
  sceneEpoch = 2;
  rejectProbe?.(new Error("GPU browser scene reset during probe"));
  await Bun.sleep(0);

  expect(element<HTMLOutputElement>("#gpuEpoch").value).toBe("2");
  expect(renderCalls).toBe(2);
  expect(element<HTMLParagraphElement>("#gpuProbeMessage").textContent).toBe(
    "Cell reading canceled by reset.",
  );
  expect(element<HTMLButtonElement>("#gpuPaintAt").disabled).toBe(false);
});

test("connects sparse pointer events and the final pointer-up with one frozen brush", () => {
  preparePainting();
  const renderedBefore = renderCalls;
  pointer("pointerdown", 118, 89);
  element<HTMLSelectElement>("#gpuPaintMaterial").value = "air";
  element<HTMLInputElement>("#gpuPaintRadius").value = "12";
  pointer("pointermove", 240, 89);
  pointer("pointerup", 354, 89);
  expect(paintCalls).toEqual([[118, 89, 4, "water"]]);
  expect(strokeCalls).toEqual([
    [118, 89, 240, 89, 4, "water"],
    [240, 89, 354, 89, 4, "water"],
  ]);
  expect(renderCalls - renderedBefore).toBe(3);
  expect(element<HTMLCanvasElement>("#gpuCanvas").hasPointerCapture(1)).toBe(false);
});

test("ignores secondary pointers and starts no bridge after leaving the canvas", () => {
  preparePainting();
  pointer("pointerdown", 100, 80);
  pointer("pointerdown", 250, 80, 2, false);
  pointer("pointermove", 300, 80, 2, false);
  pointer("pointerup", 300, 80, 2, false);
  pointer("pointermove", 120, 80);
  pointer("pointermove", 500, 80);
  pointer("pointermove", 350, 80);
  pointer("pointerup", 350, 80);
  expect(paintCalls).toEqual([[100, 80, 4, "water"]]);
  expect(strokeCalls).toEqual([[100, 80, 120, 80, 4, "water"]]);
});

test("cancel, lost capture, reset, and hiding the page end the current stroke", () => {
  const canvas = element<HTMLCanvasElement>("#gpuCanvas");
  for (const stop of [
    () => pointer("pointercancel", 100, 80),
    () => pointer("lostpointercapture", 100, 80),
    () => element<HTMLButtonElement>("#gpuReset").click(),
    () => {
      Object.defineProperty(dom.document, "hidden", {
        configurable: true,
        value: true,
      });
      dom.document.dispatchEvent(new dom.Event("visibilitychange"));
      pointer("pointerdown", 200, 80);
      Object.defineProperty(dom.document, "hidden", {
        configurable: true,
        value: false,
      });
      dom.document.dispatchEvent(new dom.Event("visibilitychange"));
    },
  ]) {
    preparePainting();
    pointer("pointerdown", 100, 80);
    stop();
    pointer("pointermove", 300, 80);
    pointer("pointerup", 350, 80);
    expect(paintCalls).toHaveLength(1);
    expect(strokeCalls).toHaveLength(0);
    expect(canvas.hasPointerCapture(1)).toBe(false);
  }
});

test("an active probe ends a stroke and blocks painting", async () => {
  preparePainting();
  pointer("pointerdown", 100, 80);
  element<HTMLButtonElement>("#gpuProbeAt").click();
  pointer("pointermove", 200, 80);
  pointer("pointerdown", 250, 80);
  expect(paintCalls).toHaveLength(1);
  expect(strokeCalls).toHaveLength(0);
  probeInFlight = false;
  rejectProbe?.(new Error("Probe canceled by test"));
  await Bun.sleep(0);
  pointer("pointermove", 300, 80);
  expect(strokeCalls).toHaveLength(0);
});

test("a failed GPU step blocks painting until reset", async () => {
  preparePainting();
  resumeAndStep();
  rejectStep?.(new Error("GPU test step failed"));
  await Bun.sleep(0);
  pointer("pointerdown", 100, 80);
  pointer("pointerup", 100, 80);
  expect(paintCalls).toHaveLength(0);
  expect(element<HTMLParagraphElement>("#gpuError").hidden).toBe(false);
  element<HTMLButtonElement>("#gpuReset").click();
  pointer("pointerdown", 200, 80);
  pointer("pointerup", 200, 80);
  expect(paintCalls).toEqual([[200, 80, 4, "water"]]);
});

test("running input commits once at the next completed tick, never inside one", async () => {
  preparePainting();
  resumeAndStep();
  pointer("pointerdown", 100, 80);
  pointer("pointermove", 150, 80);
  expect(element<HTMLCanvasElement>("#gpuCanvas").hasPointerCapture(1)).toBe(true);
  await finishStep(0.5 / 60);
  expect(paintCalls).toHaveLength(0);
  expect(strokeCalls).toHaveLength(0);

  frameCallback?.(0);
  pointer("pointerup", 200, 80);
  await finishStep(0);
  expect(paintCalls).toEqual([[100, 80, 4, "water"]]);
  expect(strokeCalls).toEqual([
    [100, 80, 150, 80, 4, "water"],
    [150, 80, 200, 80, 4, "water"],
  ]);
  expect(element<HTMLParagraphElement>("#gpuPaintMessage").textContent).toBe(
    "Water brush accepted at cell 200, 80. Fixed walls stay unchanged.",
  );
  expect(element<HTMLParagraphElement>("#gpuError").hidden).toBe(true);

  frameCallback?.(0);
  await finishStep(0);
  expect(paintCalls).toHaveLength(1);
  expect(strokeCalls).toHaveLength(2);
  element<HTMLButtonElement>("#gpuPause").click();
});

test("pause inside an outer tick finishes that tick before queued paint commits", async () => {
  preparePainting();
  resumeAndStep();
  await finishStep(0.5 / 60);
  element<HTMLButtonElement>("#gpuPause").click();
  expect(element<HTMLSpanElement>("#gpuStatus").textContent).toBe(
    "Pausing after current GPU tick",
  );
  expect(element<HTMLButtonElement>("#gpuProbeAt").disabled).toBe(true);
  pointer("pointerdown", 100, 80);
  pointer("pointerup", 100, 80);
  expect(paintCalls).toHaveLength(0);

  frameCallback?.(0);
  expect(stepInFlight).toBe(true);
  await finishStep(0);
  expect(paintCalls).toEqual([[100, 80, 4, "water"]]);
  expect(element<HTMLSpanElement>("#gpuStatus").textContent).toBe("Paused");
  frameCallback?.(0);
  expect(stepInFlight).toBe(false);
});

test("reset drops queued paint and the stale step leaves the new epoch untouched", async () => {
  preparePainting();
  const epochBefore = sceneEpoch;
  resumeAndStep();
  pointer("pointerdown", 100, 80);
  pointer("pointermove", 150, 80);
  element<HTMLButtonElement>("#gpuReset").click();
  expect(resetPending).toBe(true);
  pointer("pointerdown", 120, 80);
  await finishStep(0);

  expect(sceneEpoch).toBe(epochBefore + 1);
  expect(element<HTMLOutputElement>("#gpuEpoch").value).toBe(String(sceneEpoch));
  expect(element<HTMLParagraphElement>("#gpuError").hidden).toBe(true);
  expect(paintCalls).toHaveLength(0);
  expect(strokeCalls).toHaveLength(0);
  expect(stateRevision).toBe(0);

  frameCallback?.(0);
  pointer("pointerdown", 200, 80);
  pointer("pointerup", 200, 80);
  await finishStep(0);
  expect(paintCalls).toEqual([[200, 80, 4, "water"]]);
  expect(strokeCalls).toHaveLength(0);
  element<HTMLButtonElement>("#gpuPause").click();
});

test("a full paint queue rejects input visibly instead of dropping it", async () => {
  preparePainting();
  resumeAndStep();
  pointer("pointerdown", 0, 10);
  for (let x = 1; x < 64; x++) pointer("pointermove", x, 10);
  const canvas = element<HTMLCanvasElement>("#gpuCanvas");
  expect(canvas.hasPointerCapture(1)).toBe(true);
  pointer("pointermove", 64, 10);
  expect(element<HTMLParagraphElement>("#gpuPaintMessage").textContent).toBe(
    "Paint at cell 64, 10 rejected. 64 commands already wait for the next GPU tick.",
  );
  expect(canvas.hasPointerCapture(1)).toBe(false);
  pointer("pointerdown", 70, 10);
  expect(canvas.hasPointerCapture(1)).toBe(false);
  expect(element<HTMLParagraphElement>("#gpuPaintMessage").textContent).toBe(
    "Paint at cell 70, 10 rejected. 64 commands already wait for the next GPU tick.",
  );

  await finishStep(0);
  expect(paintCalls).toEqual([[0, 10, 4, "water"]]);
  expect(strokeCalls).toHaveLength(63);
  expect(strokeCalls.at(-1)).toEqual([62, 10, 63, 10, 4, "water"]);
  element<HTMLButtonElement>("#gpuPause").click();
});

test("coordinate painting remains available without a pointer stroke", () => {
  preparePainting();
  element<HTMLInputElement>("#gpuPaintX").value = "250";
  element<HTMLInputElement>("#gpuPaintY").value = "70";
  element<HTMLButtonElement>("#gpuPaintAt").click();
  expect(paintCalls).toEqual([[250, 70, 4, "water"]]);
  expect(strokeCalls).toHaveLength(0);
});

test("reloads a freed scene on a back-forward cache restore", () => {
  preparePainting();
  pointer("pointerdown", 100, 80);
  dom.dispatchEvent(transition("pagehide", true));
  pointer("pointermove", 200, 80);
  pointer("pointerdown", 250, 80);
  expect(paintCalls).toHaveLength(1);
  expect(strokeCalls).toHaveLength(0);
  expect(disposeCalls).toBe(1);
  expect(freeCalls).toBe(1);
  dom.dispatchEvent(transition("pageshow", false));
  expect(reloadCalls).toBe(0);
  dom.dispatchEvent(transition("pageshow", true));
  expect(reloadCalls).toBe(1);
  dom.dispatchEvent(transition("pagehide", false));
  expect(disposeCalls).toBe(1);
  expect(freeCalls).toBe(1);
});

test("the default page loads no qualification recorder and calls no instrumentation", () => {
  expect(renderCalls).toBeGreaterThan(1);
  expect(qualificationLoads).toBe(qualificationLoadsBeforePage);
  expect(qualificationInstalls).toBe(0);
  expect("gpuQualification" in dom).toBe(false);
  expect(opticalTagCalls).toBe(0);
  expect(drawStampCalls).toBe(0);
});
