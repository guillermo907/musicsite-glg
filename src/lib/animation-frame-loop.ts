export type AnimationFrameLoop = {
  cancel: () => void;
  schedule: () => void;
};

type AnimationFrameLoopOptions = {
  cancelFrame: (frameId: number) => void;
  onFrame: (timestamp: number) => void;
  requestFrame: (callback: FrameRequestCallback) => number;
};

/** Keeps an animation owner to exactly one pending browser frame. */
export function createAnimationFrameLoop({
  cancelFrame,
  onFrame,
  requestFrame,
}: AnimationFrameLoopOptions): AnimationFrameLoop {
  let pendingFrameId: number | null = null;

  return {
    cancel() {
      if (pendingFrameId === null) return;
      cancelFrame(pendingFrameId);
      pendingFrameId = null;
    },
    schedule() {
      if (pendingFrameId !== null) return;
      pendingFrameId = requestFrame((timestamp) => {
        pendingFrameId = null;
        onFrame(timestamp);
      });
    },
  };
}
