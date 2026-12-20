import type { BrowserGpuSceneSession } from "../engine-client/wasm";
import type { QualificationConfig } from "./config";
import { QualificationRecorder, type RecorderSnapshot } from "./log";

/** Rows per record table. A 5 s run at 120 Hz uses about 600 draw rows. */
const RECORD_CAPACITY = 32_768;
/** Bounds retained presses when the browser does not deliver a release or click. */
const CONTROL_PRESS_LIMIT = 32;

// Vite replaces these public values at build time. Bun tests have no Vite environment.
const env = typeof import.meta.env?.DEV === "boolean" ? import.meta.env : undefined;

export interface QualificationSnapshot extends RecorderSnapshot {
  tag: boolean;
  timeOrigin: number;
  build: {
    mode: string | null;
    release: string | null;
    revision: string | null;
    moduleUrl: string;
    wasmUrls: string[];
  };
  scene: { backend: string; adapter: unknown } | null;
  environment: {
    url: string;
    userAgent: string;
    devicePixelRatio: number;
    canvas: {
      width: number;
      height: number;
      clientWidth: number;
      clientHeight: number;
    };
  };
}

/** Console API on `window.gpuQualification`. */
export interface QualificationApi {
  snapshot(): QualificationSnapshot;
  clear(): void;
  setTag(enabled: boolean): void;
  setLogging(enabled: boolean): void;
}

export interface QualificationPage {
  recorder: QualificationRecorder;
  /** Consumes the pointerdown ordinal of a trusted control click, if matched. */
  controlInputId(event: MouseEvent): number | undefined;
  /** Connects the scene and applies the requested tag before its first draw. */
  attach(scene: BrowserGpuSceneSession): void;
}

function requireBoolean(enabled: unknown, name: string): asserts enabled is boolean {
  if (typeof enabled !== "boolean") throw new TypeError(`${name} needs true or false`);
}

/**
 * Installs the opt-in qualification recorder for the GPU preview.
 * It counts every pointerdown on the page in the capture phase, so the ordinal
 * exists before the canvas handler reads it.
 */
export function installQualification(
  config: QualificationConfig,
  canvas: HTMLCanvasElement,
  controlButtons: readonly HTMLButtonElement[],
): QualificationPage {
  const recorder = new QualificationRecorder(RECORD_CAPACITY, config.log);
  let scene: BrowserGpuSceneSession | undefined;
  let tag = config.tag;

  const presses = new Map<number, { button: HTMLButtonElement; inputId: number }>();
  window.addEventListener(
    "pointerdown",
    (event) => {
      recorder.pointerdown();
      if (!event.isTrusted) return;
      presses.delete(event.pointerId);
      const target = event.target;
      if (event.button !== 0 || !(target instanceof window.Node)) return;
      const button = controlButtons.find((control) => control.contains(target));
      if (!button) return;
      if (presses.size === CONTROL_PRESS_LIMIT) {
        const oldest = presses.keys().next();
        if (!oldest.done) presses.delete(oldest.value);
      }
      presses.set(event.pointerId, { button, inputId: recorder.inputId });
    },
    { capture: true },
  );
  window.addEventListener(
    "pointerup",
    (event) => {
      if (!event.isTrusted) return;
      const press = presses.get(event.pointerId);
      const target = event.target;
      if (
        press &&
        (!(target instanceof window.Node) || !press.button.contains(target))
      ) {
        presses.delete(event.pointerId);
      }
    },
    { capture: true },
  );
  window.addEventListener(
    "pointercancel",
    (event) => {
      if (event.isTrusted) presses.delete(event.pointerId);
    },
    { capture: true },
  );
  window.addEventListener("blur", () => presses.clear());

  const api: QualificationApi = {
    snapshot() {
      const bounds = canvas.getBoundingClientRect();
      return {
        ...recorder.snapshot(),
        tag,
        timeOrigin: performance.timeOrigin,
        build: {
          mode: env?.MODE ?? null,
          release: env?.VITE_SENTRY_RELEASE ?? null,
          revision: env?.VITE_SENTRY_REVISION ?? null,
          moduleUrl: import.meta.url,
          wasmUrls: performance
            .getEntriesByType("resource")
            .map((entry) => entry.name)
            .filter((name) => new URL(name).pathname.endsWith(".wasm")),
        },
        scene: scene
          ? {
              backend: scene.backend(),
              adapter: JSON.parse(scene.adapter_info_json()),
            }
          : null,
        environment: {
          url: location.href,
          userAgent: navigator.userAgent,
          devicePixelRatio: window.devicePixelRatio,
          canvas: {
            width: canvas.width,
            height: canvas.height,
            clientWidth: bounds.width,
            clientHeight: bounds.height,
          },
        },
      };
    },
    clear: () => recorder.clear(),
    setTag(enabled) {
      requireBoolean(enabled, "setTag");
      tag = enabled;
      scene?.setOpticalTag(enabled);
    },
    setLogging(enabled) {
      requireBoolean(enabled, "setLogging");
      recorder.setRecording(enabled);
    },
  };
  Object.defineProperty(window, "gpuQualification", {
    configurable: true,
    value: api,
  });

  return {
    recorder,
    controlInputId(event) {
      if (
        !event.isTrusted ||
        !(event instanceof window.PointerEvent) ||
        event.detail === 0
      ) {
        return;
      }
      const press = presses.get(event.pointerId);
      presses.delete(event.pointerId);
      if (press && press.button === event.currentTarget) return press.inputId;
    },
    attach(attached) {
      scene = attached;
      if (tag) attached.setOpticalTag(true);
    },
  };
}
