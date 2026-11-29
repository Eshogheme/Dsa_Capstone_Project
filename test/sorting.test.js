import test from "node:test";
import assert from "node:assert/strict";
import { mergeSort } from "../src/domain/sorting.js";

test("mergeSort sorts values and returns a new array", () => {
  const input = [5, 1, 4, 2, 3];
  const result = mergeSort(input, (a, b) => a - b);
  assert.deepEqual(result, [1, 2, 3, 4, 5]);
  assert.notEqual(result, input);
  assert.deepEqual(input, [5, 1, 4, 2, 3]);
});

test("mergeSort is stable", () => {
  const input = [
    { key: 2, name: "first two" },
    { key: 1, name: "one" },
    { key: 2, name: "second two" },
    { key: 2, name: "third two" }
  ];
  const result = mergeSort(input, (a, b) => a.key - b.key);
  assert.deepEqual(result.map(item => item.name),
    ["one", "first two", "second two", "third two"]);
});

test("mergeSort handles an empty list", () => {
  const input = [];
  const result = mergeSort(input, (a, b) => a - b);
  assert.deepEqual(result, []);
  assert.notEqual(result, input);
});
