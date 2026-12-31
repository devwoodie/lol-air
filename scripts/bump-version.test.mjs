import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isValidVersion,
  setCargoLockVersion,
  setCargoTomlVersion,
  setJsonVersion,
} from "./bump-version.mjs";

describe("버전 올리기", () => {
  it("semver 만 받는다", () => {
    for (const ok of ["0.1.0", "1.2.3", "0.2.0-beta.1"]) assert.ok(isValidVersion(ok), ok);
    for (const bad of ["1.2", "v1.2.3", "01.2.3", "1.2.3+build", "abc", ""]) {
      assert.ok(!isValidVersion(bad), bad);
    }
  });

  it("json 의 version 만 바꾼다", () => {
    const text = `${JSON.stringify({ name: "x", version: "0.1.0", deps: { a: "1.0.0" } }, null, 2)}\n`;
    const next = JSON.parse(setJsonVersion(text, "0.2.0"));
    assert.equal(next.version, "0.2.0");
    assert.equal(next.deps.a, "1.0.0");
    assert.throws(() => setJsonVersion("{}", "0.2.0"));
  });

  it("Cargo.toml 은 [package] version 만", () => {
    const toml = `[package]\nname = "lol-air"\nversion = "0.1.0"\n\n[dependencies]\nserde = { version = "1" }\n`;
    const next = setCargoTomlVersion(toml, "0.2.0");
    assert.match(next, /\nversion = "0.2.0"\n/);
    assert.match(next, /serde = \{ version = "1" \}/);
  });

  it("Cargo.lock 은 lol-air 항목만", () => {
    const lock = `[[package]]\nname = "libc"\nversion = "0.1.0"\n\n[[package]]\nname = "lol-air"\nversion = "0.1.0"\n`;
    const next = setCargoLockVersion(lock, "0.2.0");
    assert.match(next, /name = "libc"\nversion = "0.1.0"/);
    assert.match(next, /name = "lol-air"\nversion = "0.2.0"/);
    assert.throws(() => setCargoLockVersion("", "0.2.0"));
  });
});
