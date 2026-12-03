import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, parse, satisfies } from "../src/semver.ts";

test("parse: valid versions", () => {
  assert.deepEqual(parse("1.2.3"), { major: 1, minor: 2, patch: 3, prerelease: [] });
  assert.deepEqual(parse("v1.2.3"), { major: 1, minor: 2, patch: 3, prerelease: [] });
  assert.deepEqual(parse("  1.2.3 "), { major: 1, minor: 2, patch: 3, prerelease: [] });
  assert.deepEqual(parse("1.2.3-beta.2"), { major: 1, minor: 2, patch: 3, prerelease: ["beta", 2] });
  assert.deepEqual(parse("0.0.0"), { major: 0, minor: 0, patch: 0, prerelease: [] });
});

test("parse: invalid versions", () => {
  for (const v of ["1.2", "1", "01.2.3", "1.02.3", "1.2.03", "a.b.c", "1.2.3+build", "", "1.2.3-"]) {
    assert.equal(parse(v), null, v);
  }
});

test("compare: numeric parts", () => {
  assert.equal(compare("1.10.0", "1.9.0"), 1);
  assert.equal(compare("1.9.0", "1.10.0"), -1);
  assert.equal(compare("2.0.0", "10.0.0"), -1);
  assert.equal(compare("1.0.10", "1.0.9"), 1);
  assert.equal(compare("1.2.3", "v1.2.3"), 0);
});

test("compare: prerelease rules", () => {
  assert.equal(compare("1.0.0-rc.1", "1.0.0"), -1);
  assert.equal(compare("1.0.0", "1.0.0-rc.1"), 1);
  assert.equal(compare("1.0.0-beta.10", "1.0.0-beta.2"), 1);
  assert.equal(compare("1.0.0-beta.2", "1.0.0-beta.10"), -1);
  assert.equal(compare("1.0.0-1", "1.0.0-alpha"), -1);
  assert.equal(compare("1.0.0-alpha", "1.0.0-1"), 1);
  assert.equal(compare("1.0.0-alpha", "1.0.0-beta"), -1);
  assert.equal(compare("1.0.0-alpha", "1.0.0-alpha.1"), -1);
  assert.equal(compare("1.0.0-alpha.1", "1.0.0-alpha"), 1);
  assert.equal(compare("1.0.0-alpha.1", "1.0.0-alpha.1"), 0);
});

test("compare: throws on invalid input", () => {
  assert.throws(() => compare("1.2", "1.2.3"));
  assert.throws(() => compare("1.2.3", "nope"));
});

test("satisfies: exact and comparisons", () => {
  assert.equal(satisfies("1.2.3", "1.2.3"), true);
  assert.equal(satisfies("1.2.3", "=1.2.3"), true);
  assert.equal(satisfies("1.2.4", "1.2.3"), false);
  assert.equal(satisfies("1.2.4", ">1.2.3"), true);
  assert.equal(satisfies("1.2.3", ">1.2.3"), false);
  assert.equal(satisfies("1.2.3", ">=1.2.3"), true);
  assert.equal(satisfies("1.2.2", ">=1.2.3"), false);
  assert.equal(satisfies("1.2.2", "<1.2.3"), true);
  assert.equal(satisfies("1.2.3", "<1.2.3"), false);
  assert.equal(satisfies("1.2.3", "<=1.2.3"), true);
  assert.equal(satisfies("1.2.4", "<=1.2.3"), false);
});

test("satisfies: caret", () => {
  assert.equal(satisfies("1.9.9", "^1.2.3"), true);
  assert.equal(satisfies("2.0.0", "^1.2.3"), false);
  assert.equal(satisfies("1.2.2", "^1.2.3"), false);
  assert.equal(satisfies("0.2.9", "^0.2.3"), true);
  assert.equal(satisfies("0.3.0", "^0.2.3"), false);
  assert.equal(satisfies("0.0.3", "^0.0.3"), true);
  assert.equal(satisfies("0.0.4", "^0.0.3"), false);
});

test("satisfies: tilde", () => {
  assert.equal(satisfies("1.2.9", "~1.2.3"), true);
  assert.equal(satisfies("1.3.0", "~1.2.3"), false);
  assert.equal(satisfies("1.2.2", "~1.2.3"), false);
});

test("satisfies: x-ranges and *", () => {
  assert.equal(satisfies("1.9.9", "1.x"), true);
  assert.equal(satisfies("2.0.0", "1.x"), false);
  assert.equal(satisfies("0.9.9", "1.x"), false);
  assert.equal(satisfies("1.2.9", "1.2.x"), true);
  assert.equal(satisfies("1.3.0", "1.2.x"), false);
  assert.equal(satisfies("42.0.0", "*"), true);
});

test("satisfies: AND and OR", () => {
  assert.equal(satisfies("1.3.0", ">=1.2.0 <1.5.0"), true);
  assert.equal(satisfies("1.5.0", ">=1.2.0 <1.5.0"), false);
  assert.equal(satisfies("1.1.0", ">=1.2.0 <1.5.0"), false);
  assert.equal(satisfies("2.3.0", "^1.0.0 || ^2.0.0"), true);
  assert.equal(satisfies("1.3.0", "^1.0.0 || ^2.0.0"), true);
  assert.equal(satisfies("3.0.0", "^1.0.0 || ^2.0.0"), false);
});

test("satisfies: prereleases only match exact comparators", () => {
  assert.equal(satisfies("1.0.0-rc.1", "1.0.0-rc.1"), true);
  assert.equal(satisfies("1.0.0-rc.1", ">=0.9.0"), false);
  assert.equal(satisfies("1.0.0-rc.1", "^1.0.0-rc.0"), false);
  assert.equal(satisfies("1.1.0-rc.1", "1.x"), false);
});

test("satisfies: invalid input", () => {
  assert.equal(satisfies("1.2", "^1.0.0"), false);
  assert.equal(satisfies("nope", "*"), false);
  assert.throws(() => satisfies("1.2.3", "^nope"));
  assert.throws(() => satisfies("1.2.3", ">=1.2"));
});
