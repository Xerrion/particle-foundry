import loadWasm, {
  type BrowserGpuScene,
  create_browser_gpu_scene,
  type Engine,
  initialize,
} from "../../generated/wasm/particle_wasm";

// Low-level boundary exports let the browser fixture check Rust input validation and MIME.
export { initialize as initializeWasmEngine };
export const wasmAssetUrl = new URL(
  "../../generated/wasm/particle_wasm_bg.wasm",
  import.meta.url,
);

let bindings: ReturnType<typeof loadWasm> | undefined;

/** Identity of the most recent draw that the scene presented. */
export interface DrawStamp {
  /** Presented draws counted from 1 by the scene wrapper. Reset does not restart it. */
  drawSeq: number;
  epoch: number;
  stateRevision: number;
  tick: number;
  /** True when the draw contained the optical frame tag. */
  tagged: boolean;
}

export interface BrowserGpuSceneSession {
  backend(): string;
  adapter_info_json(): string;
  status_json(): string;
  enable_pressure_diagnostics(capacity: number): void;
  disable_pressure_diagnostics(): void;
  take_pressure_diagnostics_json(): string;
  render(): boolean;
  /** Draws the optical frame tag from the next `render()`. It is off by default. */
  setOpticalTag(enabled: boolean): void;
  /** Stamp of the last presented draw. Null before the first draw or after a skipped one. */
  drawStamp(): DrawStamp | null;
  resize(width: number, height: number): void;
  advance(maxSubsteps: number): Promise<string>;
  paint(
    centerX: number,
    centerY: number,
    radius: number,
    material: "water" | "air",
  ): string;
  paintStroke(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    radius: number,
    material: "water" | "air",
  ): string;
  probe(x: number, y: number): Promise<string>;
  checkpoint_prototype(): Promise<Uint8Array>;
  reset(): string;
  dispose(): void;
  free(): void;
}

function positiveSafeInteger(value: number, label: string, maximum: number): void {
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
    throw new RangeError(`${label} must be an integer between 1 and ${maximum}`);
  }
}

function nonnegativeSafeInteger(value: number, label: string, maximum: number): void {
  if (!Number.isSafeInteger(value) || value < 0 || value > maximum) {
    throw new RangeError(`${label} must be an integer between 0 and ${maximum}`);
  }
}

function safeInteger(value: unknown, minimum: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;
}

/** Parses the scene's draw stamp JSON. A malformed stamp throws. */
export function parseDrawStamp(value: string): DrawStamp {
  const parsed: unknown = JSON.parse(value);
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("GPU scene returned an invalid draw stamp");
  }
  const { drawSeq, epoch, stateRevision, tick, tagged } = parsed as Record<
    string,
    unknown
  >;
  if (
    !safeInteger(drawSeq, 1) ||
    !safeInteger(epoch, 1) ||
    !safeInteger(stateRevision, 0) ||
    !safeInteger(tick, 0) ||
    typeof tagged !== "boolean"
  ) {
    throw new Error("GPU scene returned an invalid draw stamp");
  }
  return { drawSeq, epoch, stateRevision, tick, tagged };
}

function checkedBrowserScene(raw: BrowserGpuScene): BrowserGpuSceneSession {
  return {
    backend: () => raw.backend(),
    adapter_info_json: () => raw.adapter_info_json(),
    status_json: () => raw.status_json(),
    enable_pressure_diagnostics(capacity) {
      positiveSafeInteger(capacity, "GPU pressure diagnostic capacity", 65_536);
      raw.enable_pressure_diagnostics(capacity);
    },
    disable_pressure_diagnostics: () => raw.disable_pressure_diagnostics(),
    take_pressure_diagnostics_json: () => raw.take_pressure_diagnostics_json(),
    render: () => raw.render(),
    setOpticalTag(enabled) {
      if (typeof enabled !== "boolean") {
        throw new TypeError("GPU optical tag switch must be a boolean");
      }
      raw.set_optical_tag(enabled);
    },
    drawStamp() {
      const stamp = raw.draw_stamp();
      return stamp === undefined ? null : parseDrawStamp(stamp);
    },
    resize(width, height) {
      positiveSafeInteger(width, "GPU canvas width", 0xffff_ffff);
      positiveSafeInteger(height, "GPU canvas height", 0xffff_ffff);
      raw.resize(width, height);
    },
    advance(maxSubsteps) {
      positiveSafeInteger(maxSubsteps, "GPU substep budget", 8);
      return raw.advance(maxSubsteps) as Promise<string>;
    },
    paint(centerX, centerY, radius, material) {
      nonnegativeSafeInteger(centerX, "GPU paint x", 479);
      nonnegativeSafeInteger(centerY, "GPU paint y", 269);
      nonnegativeSafeInteger(radius, "GPU paint radius", 16);
      if (material !== "water" && material !== "air") {
        throw new RangeError("GPU paint material must be water or air");
      }
      return raw.paint(centerX, centerY, radius, material);
    },
    paintStroke(fromX, fromY, toX, toY, radius, material) {
      nonnegativeSafeInteger(fromX, "GPU stroke start x", 479);
      nonnegativeSafeInteger(fromY, "GPU stroke start y", 269);
      nonnegativeSafeInteger(toX, "GPU stroke end x", 479);
      nonnegativeSafeInteger(toY, "GPU stroke end y", 269);
      nonnegativeSafeInteger(radius, "GPU paint radius", 16);
      if (material !== "water" && material !== "air") {
        throw new RangeError("GPU paint material must be water or air");
      }
      return raw.paint_stroke(fromX, fromY, toX, toY, radius, material);
    },
    probe(x, y) {
      nonnegativeSafeInteger(x, "GPU probe x", 479);
      nonnegativeSafeInteger(y, "GPU probe y", 269);
      return raw.probe(x, y) as Promise<string>;
    },
    checkpoint_prototype: () => raw.checkpoint_prototype() as Promise<Uint8Array>,
    reset: () => raw.reset(),
    dispose: () => raw.dispose(),
    free: () => raw.free(),
  };
}

async function ready(): Promise<void> {
  bindings ??= loadWasm().catch((error: unknown) => {
    bindings = undefined;
    throw error;
  });
  await bindings;
}

/** Creates the opt-in browser scene before any 2D context is selected. */
export async function initializeBrowserGpuScene(
  canvas: HTMLCanvasElement,
): Promise<BrowserGpuSceneSession> {
  if (canvas.width < 1 || canvas.height < 1) {
    throw new RangeError("GPU canvas backing dimensions must be positive");
  }
  await ready();
  return checkedBrowserScene(await create_browser_gpu_scene(canvas));
}

/** Initializes the experimental lifecycle boundary; it does not replace a legacy scene. */
export async function initializeEngine(
  width: number,
  height: number,
  execution: "cpu-reference" | "wgpu",
): Promise<Engine> {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1
  ) {
    throw new RangeError("Engine dimensions must be positive integers");
  }
  await ready();
  return initialize(width, height, execution);
}
