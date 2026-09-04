import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createAnimationFrameLoop } from "../src/lib/animation-frame-loop";

test("animation frame loop schedules only one frame and cancels it completely", () => {
  let nextFrameId = 1;
  const queued = new Map<number, FrameRequestCallback>();
  const cancelled: number[] = [];

  const loop = createAnimationFrameLoop({
    requestFrame(callback) {
      const frameId = nextFrameId++;
      queued.set(frameId, callback);
      return frameId;
    },
    cancelFrame(frameId) {
      cancelled.push(frameId);
      queued.delete(frameId);
    },
    onFrame() {},
  });

  loop.schedule();
  loop.schedule();
  assert.equal(queued.size, 1, "visibility and setup must share one pending frame");

  loop.cancel();
  assert.deepEqual(cancelled, [1]);
  assert.equal(queued.size, 0, "disabling animation must leave no live frame");

  loop.cancel();
  assert.deepEqual(cancelled, [1], "repeated cancellation must be harmless");
});

test("a completed frame can schedule one successor without parallel loops", () => {
  let nextFrameId = 1;
  const queued = new Map<number, FrameRequestCallback>();
  let renderedFrames = 0;
  const loop = createAnimationFrameLoop({
    requestFrame(callback) {
      const frameId = nextFrameId++;
      queued.set(frameId, callback);
      return frameId;
    },
    cancelFrame(frameId) {
      queued.delete(frameId);
    },
    onFrame() {
      renderedFrames += 1;
      loop.schedule();
      loop.schedule();
    },
  });

  loop.schedule();
  const firstFrame = queued.get(1);
  assert.ok(firstFrame);
  queued.delete(1);
  firstFrame(16);

  assert.equal(renderedFrames, 1);
  assert.deepEqual([...queued.keys()], [2]);

  loop.cancel();
  assert.equal(queued.size, 0);
});

test("decorative CSS has an explicit animation-off state", async () => {
  const styles = await readFile(
    "src/components/ui/decorative-shapes.module.scss",
    "utf8",
  );

  assert.match(
    styles,
    /\.root\[data-animated=["']false["']\]\s*\{\s*animation:\s*none\s*!important;/,
  );
  assert.match(
    styles,
    /\.root\[data-animated=["']true["']\]\.gallery\s*\{\s*animation:\s*shapeDrift/,
  );
});

test("Virtuoso uses the single-owner frame loop for setup, visibility, and cleanup", async () => {
  const component = await readFile(
    "src/components/ui/decorative-shapes.tsx",
    "utf8",
  );
  const canvasEffect = component.slice(
    component.indexOf("function VirtuosoBurstCanvas"),
    component.indexOf("export function DecorativeShapes"),
  );

  assert.match(canvasEffect, /createAnimationFrameLoop/);
  assert.match(canvasEffect, /if \(inView && isAnimated\)[\s\S]*?animationLoop\.schedule\(\)/);
  assert.match(canvasEffect, /if \(isAnimated\)[\s\S]*?animationLoop\.schedule\(\)/);
  assert.match(canvasEffect, /return \(\) => \{[\s\S]*?animationLoop\.cancel\(\)/);
  assert.doesNotMatch(canvasEffect, /animationFrameId/);
});
