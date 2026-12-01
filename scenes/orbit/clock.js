// The scene clock: the single source of time for every movement in a scene.
//
// Why it exists: if each element read real time for itself, we could not pause,
// slow down or scrub the whole scene. Instead, elements are drawn as a function
// of "scene time", and only this file knows how scene time relates to real time.
// It lives in the scene folder for now and will move to anatomy/ later.

// A long gap between two frames (a stalled or background tab) should not make
// the scene leap forward, so one frame never advances more than this.
const MAX_FRAME_MS = 100;

export function createClock() {
  let time = 0; // scene time, in milliseconds
  let rate = 1; // 1 = normal speed, 0.25 = quarter speed
  let playing = false;
  let frameId = 0;
  let lastStamp = null; // real timestamp of the previous frame
  const listeners = new Set();

  function emit() {
    for (const listener of listeners) listener({ time, rate, playing });
  }

  function frame(stamp) {
    // Book the next frame first, so a listener can still call pause().
    frameId = requestAnimationFrame(frame);
    if (lastStamp !== null) {
      time += Math.min(stamp - lastStamp, MAX_FRAME_MS) * rate;
      emit();
    }
    lastStamp = stamp;
  }

  // Browsers stop sending frames to hidden tabs. Forgetting the last timestamp
  // makes the scene resume exactly where the viewer left it.
  document.addEventListener('visibilitychange', () => {
    lastStamp = null;
  });

  return {
    get time() { return time; },
    get rate() { return rate; },
    get playing() { return playing; },

    play() {
      if (playing) return;
      playing = true;
      lastStamp = null; // time spent paused does not count
      frameId = requestAnimationFrame(frame);
      emit();
    },

    pause() {
      if (!playing) return;
      playing = false;
      cancelAnimationFrame(frameId);
      emit();
    },

    toggle() {
      if (playing) this.pause();
      else this.play();
    },

    setRate(next) {
      rate = next;
      emit();
    },

    // Jump to any moment, forwards or backwards. Works while paused too.
    seek(ms) {
      time = Math.max(0, ms);
      emit();
    },

    // The listener is called right away, then after every change.
    subscribe(listener) {
      listeners.add(listener);
      listener({ time, rate, playing });
      return () => listeners.delete(listener);
    },
  };
}
