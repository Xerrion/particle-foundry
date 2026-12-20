/** Qualification switches read from the GPU preview URL. */
export interface QualificationConfig {
  /** Draw the optical frame tag from the first frame. */
  tag: boolean;
  /** Record publication, draw and input records from the start. */
  log: boolean;
}

function flag(params: URLSearchParams, name: string): boolean {
  const value = params.get(name);
  if (value === null || value === "0") return false;
  if (value === "1") return true;
  throw new Error(`The URL parameter ${name} must be 0 or 1.`);
}

/**
 * Parses `?qualify=1` with the optional `tag` and `log` switches.
 * Returns undefined when `qualify` is absent or 0, so the page loads no recorder.
 * Other values throw, so a mistyped switch cannot silently change a measured run.
 */
export function qualificationConfig(search: string): QualificationConfig | undefined {
  const params = new URLSearchParams(search);
  if (!flag(params, "qualify")) return undefined;
  return { tag: flag(params, "tag"), log: flag(params, "log") };
}
