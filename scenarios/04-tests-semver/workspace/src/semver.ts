/**
 * Minimal semantic versioning helpers used by our plugin loader.
 *
 * Versions look like `1.2.3`, optionally with a leading `v` (`v1.2.3`) and an optional
 * prerelease after a dash (`1.2.3-beta.2`). Build metadata (`+...`) is not supported.
 */

export interface SemVer {
  major: number;
  minor: number;
  patch: number;
  /** Prerelease identifiers: numeric ones as numbers, others as strings. Empty for releases. */
  prerelease: (string | number)[];
}

const NUM = "(0|[1-9]\\d*)";
const VERSION_RE = new RegExp(`^v?${NUM}\\.${NUM}\\.${NUM}(?:-([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?$`);

/**
 * Parses a version string. Returns null if it is not a valid version.
 * - Exactly three numeric parts are required (`1.2` is invalid).
 * - Numeric parts must not have leading zeros (`01.2.3` is invalid).
 * - Surrounding whitespace is ignored.
 */
export function parse(input: string): SemVer | null {
  const m = VERSION_RE.exec(input.trim());
  if (!m) return null;
  const prerelease = m[4] ? m[4].split(".").map((id) => (/^\d+$/.test(id) ? Number(id) : id)) : [];
  return { major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]), prerelease };
}

function compareIdentifiers(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") return a === b ? 0 : a < b ? -1 : 1;
  // Numeric identifiers always have lower precedence than alphanumeric ones.
  if (typeof a === "number") return -1;
  if (typeof b === "number") return 1;
  return a === b ? 0 : a < b ? -1 : 1;
}

/**
 * Compares two versions: -1 if a < b, 0 if equal, 1 if a > b. Throws on invalid input.
 * - major, then minor, then patch are compared numerically (`1.10.0` > `1.9.0`).
 * - A prerelease version is lower than the same version without prerelease (`1.0.0-rc.1` < `1.0.0`).
 * - Prerelease identifiers are compared left to right: numerically if both are numbers
 *   (`beta.10` > `beta.2`), as strings otherwise; numbers sort before strings.
 * - If all compared identifiers are equal, the version with fewer identifiers is lower
 *   (`1.0.0-alpha` < `1.0.0-alpha.1`).
 */
export function compare(a: string, b: string): -1 | 0 | 1 {
  const va = parse(a);
  const vb = parse(b);
  if (!va || !vb) throw new Error(`invalid version: ${!va ? a : b}`);
  for (const k of ["major", "minor", "patch"] as const) {
    if (va[k] !== vb[k]) return va[k] < vb[k] ? -1 : 1;
  }
  const pa = va.prerelease;
  const pb = vb.prerelease;
  if (pa.length === 0 && pb.length === 0) return 0;
  if (pa.length === 0) return 1;
  if (pb.length === 0) return -1;
  for (let i = 0; i < Math.min(pa.length, pb.length); i++) {
    const c = compareIdentifiers(pa[i], pb[i]);
    if (c !== 0) return c as -1 | 1;
  }
  return pa.length === pb.length ? 0 : pa.length < pb.length ? -1 : 1;
}

type Comparator = (v: string) => boolean;

function upperBoundCaret(v: SemVer): string {
  if (v.major > 0) return `${v.major + 1}.0.0`;
  if (v.minor > 0) return `0.${v.minor + 1}.0`;
  return `0.0.${v.patch + 1}`;
}

function comparator(token: string): Comparator {
  if (token === "*" || token === "x") return () => true;

  const xr = /^(\d+)(?:\.(\d+))?\.[xX*]$|^(\d+)\.[xX*](?:\.[xX*])?$/.exec(token);
  if (xr) {
    const major = Number(xr[1] ?? xr[3]);
    const minor = xr[2] !== undefined ? Number(xr[2]) : null;
    const lo = minor === null ? `${major}.0.0` : `${major}.${minor}.0`;
    const hi = minor === null ? `${major + 1}.0.0` : `${major}.${minor + 1}.0`;
    return (v) => compare(v, lo) >= 0 && compare(v, hi) < 0;
  }

  const m = /^(\^|~|>=|<=|>|<|=)?(.+)$/.exec(token)!;
  const op = m[1] ?? "=";
  const base = parse(m[2]);
  if (!base) throw new Error(`invalid range: ${token}`);
  const b = m[2];
  switch (op) {
    case "=": return (v) => compare(v, b) === 0;
    case ">": return (v) => compare(v, b) > 0;
    case ">=": return (v) => compare(v, b) >= 0;
    case "<": return (v) => compare(v, b) < 0;
    case "<=": return (v) => compare(v, b) <= 0;
    case "~": return (v) => compare(v, b) >= 0 && compare(v, `${base.major}.${base.minor + 1}.0`) < 0;
    case "^": return (v) => compare(v, b) >= 0 && compare(v, upperBoundCaret(base)) < 0;
  }
  throw new Error(`invalid range: ${token}`);
}

/**
 * Returns true if `version` satisfies `range`. Throws on an invalid range; returns false for an invalid version.
 *
 * Supported ranges:
 * - exact: `1.2.3` or `=1.2.3`
 * - comparisons: `>1.2.3`, `>=1.2.3`, `<1.2.3`, `<=1.2.3`
 * - caret: `^1.2.3` means >=1.2.3 <2.0.0; `^0.2.3` means >=0.2.3 <0.3.0; `^0.0.3` means >=0.0.3 <0.0.4
 * - tilde: `~1.2.3` means >=1.2.3 <1.3.0
 * - x-ranges: `1.x` (>=1.0.0 <2.0.0), `1.2.x` (>=1.2.0 <1.3.0), `*` (any version)
 * - space-separated comparators must all match (AND): `>=1.2.0 <1.5.0`
 * - `||` separates alternatives (OR): `^1.0.0 || ^2.0.0`
 *
 * A version with a prerelease only satisfies a range through an exact comparator
 * (`1.0.0-rc.1` satisfies `1.0.0-rc.1` but not `>=0.9.0` or `^1.0.0-rc.0`).
 */
export function satisfies(version: string, range: string): boolean {
  const v = parse(version);
  const alternatives = range.split("||").map((alt) => alt.trim().split(/\s+/).filter(Boolean));
  const compiled = alternatives.map((tokens) => tokens.map((t) => ({ token: t, test: comparator(t) })));
  if (!v) return false;
  return compiled.some((set) => {
    if (set.length === 0) return false;
    if (v.prerelease.length > 0) {
      return set.every((c) => parse(c.token.replace(/^=/, "")) !== null && c.test(version));
    }
    return set.every((c) => c.test(version));
  });
}
