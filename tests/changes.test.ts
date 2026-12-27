import assert from "node:assert/strict";
import test from "node:test";
import postgres from "postgres";
import { changedFields } from "../backend/changes.ts";

test("an untouched finish date is not recorded as an edit", async () => {
  // Parse the date with the real driver; no connection is opened.
  const sql = postgres("postgres://user@127.0.0.1:1/none");
  const finished = sql.options.parsers[1082]("2026-12-01");
  const old = { title: "A", notes: "", rating: "4.5", finished, cover: "" };
  const same = { title: "A", notes: "", rating: 4.5, finished: "2026-12-01", cover: "" };

  assert.deepEqual(changedFields(old, same), []);
  assert.deepEqual(changedFields(old, { ...same, notes: "New" }), ["notes"]);
  assert.deepEqual(changedFields(old, { ...same, finished: "2026-12-02" }), ["finished"]);
  assert.deepEqual(changedFields(old, { ...same, finished: null }), ["finished"]);
  assert.deepEqual(changedFields({ ...old, finished: null }, same), ["finished"]);
});
