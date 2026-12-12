import assert from "node:assert/strict";
import { test } from "node:test";
import { yesOutcomePrice } from "../src/lib/paper-market-data.ts";

test("uses the YES outcome regardless of ordering and accepts resolved prices", () => {
  assert.equal(yesOutcomePrice('["No","Yes"]', '["0.8","0.2"]'), 0.2);
  assert.equal(yesOutcomePrice(["Yes", "No"], [0, 1]), 0);
  assert.equal(yesOutcomePrice(["Yes", "No"], [1, 0]), 1);
});

test("does not invent a YES price for missing or non-binary data", () => {
  assert.equal(yesOutcomePrice(["Team A", "Team B"], [0.4, 0.6]), null);
  assert.equal(yesOutcomePrice(["Yes", "No"], [null, 1]), null);
  assert.equal(yesOutcomePrice(["Yes", "No"], ["", 1]), null);
  assert.equal(yesOutcomePrice(["Yes", "No"], [2, -1]), null);
  assert.equal(yesOutcomePrice("{", [0.4, 0.6]), null);
});
