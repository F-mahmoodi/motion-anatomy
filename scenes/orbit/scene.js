// Orbit: three sets of specimens take turns on one hidden circle. Behind them a
// scalloped seal turns and changes colour, and a specimen label changes with
// each set. A set without art gets plain circles, handy for trying out motion.
//
// The one rule: what is on screen depends only on scene time. render(t) never
// remembers the previous frame, so any moment can be drawn in any order.

import { createClock } from './clock.js';

// All measurements are in stage units; the stage is 600 x 800.
const STAGE_WIDTH = 600;

// The hidden circle every object travels on. Its centre is left of the frame,
// so only the right-hand side of the circle is ever visible.
const ORBIT = { x: -150, y: 380, radius: 500 };

// How far (in degrees) an object travels to get from its resting place to
// safely outside the frame. Below about 125 some objects would still be visible.
const SWEEP = 130;

// How much an object leans as it travels: 0 stays upright, 1 turns like it is
// bolted to a wheel.
const TILT = 0.6;

// The three places an object can rest. Angles are measured on the orbit:
// 0 points right, positive is lower on screen. Objects travel upwards
// (anticlockwise), so they set off top first to avoid running into each other.
const SLOTS = [
  { name: 'near', angle: -29, size: 130, blur: 2, delay: 0, layer: 3 },
  { name: 'main', angle: 0, size: 240, blur: 0, delay: 90, layer: 2 },
  { name: 'side', angle: 30, size: 130, blur: 0, delay: 180, layer: 1 },
];

// art or colors: one per slot, in the same order as SLOTS. art names a symbol
// in art.svg and the size of its box; colors draws placeholder circles. seal is
// the colour behind them, a paler tint so that the objects stand out.
const SETS = [
  {
    name: 'Spring',
    plate: 'Plate I',
    specimens: 'tulip, fern & bee',
    seal: '#CDE0AA', // sage with a touch of pistachio

    art: [
      { id: 'bee', size: 200 },
      { id: 'tulip', size: 320 },
      { id: 'fern', size: 190 },
    ],
  },
  {
    name: 'Summer',
    plate: 'Plate II',
    specimens: 'sunflower, lemon & butterfly',
    seal: '#B5DEEC', // clear summer sky, so the yellows stand out
    art: [
      { id: 'butterfly', size: 210 },
      { id: 'sunflower', size: 340 },
      { id: 'lemon', size: 145 },
    ],
  },
  {
    name: 'Autumn',
    plate: 'Plate III',
    specimens: 'mushroom, acorn & maple',
    seal: '#F4D58D', // soft gold
    art: [
      { id: 'maple', size: 190 },
      { id: 'mushroom', size: 300 },
      { id: 'acorn', size: 175 },
    ],
  },
];

// The scalloped shape behind the objects. Part of it lies beyond the right edge
// on purpose: the frame cuts it off, so its outline keeps changing as it turns.
const SEAL = {
  x: 420,
  y: 340,
  radius: 250,
  scallops: 20,
  ringInset: 16, // distance from the edge to the thin printed ring
  turn: 75, // degrees per change; not a multiple of 18, so each rest differs
};

// Milliseconds.
const TIMING = {
  hold: 2200, // a set rests this long
  leave: 1200, // one object's trip out
  enter: 1300, // one object's trip in
  enterLag: 120, // newcomers wait this long so the old set moves first
  seal: 1500, // one turn and colour change of the seal
  titleOut: 500, // one line of text leaving
  titleIn: 800, // one line of text arriving
  titleInStart: 600, // when the first new line sets off
  titleStagger: 80, // between one line and the next
};

const TITLE_LINES = ['plate', 'name', 'specimens'];

const lastDelay = Math.max(...SLOTS.map((slot) => slot.delay));
const lastLineDelay = (TITLE_LINES.length - 1) * TIMING.titleStagger;
// A change lasts until its slowest part has finished.
const TRANSITION = Math.max(
  TIMING.leave + lastDelay,
  TIMING.enterLag + lastDelay + TIMING.enter,
  TIMING.seal,
  TIMING.titleOut + lastLineDelay,
  TIMING.titleInStart + lastLineDelay + TIMING.titleIn,
);
const CYCLE = TIMING.hold + TRANSITION;

// --- Easing ---------------------------------------------------------------

// The same curve as CSS cubic-bezier(x1, y1, x2, y2), so values found in the
// browser's easing editor can be pasted here.
function cubicBezier(x1, y1, x2, y2) {
  const at = (a, b, u) =>
    3 * a * u * (1 - u) ** 2 + 3 * b * u ** 2 * (1 - u) + u ** 3;

  return (p) => {
    // x only ever increases, so halving the range finds the u where x equals p.
    let low = 0;
    let high = 1;
    for (let i = 0; i < 24; i += 1) {
      const middle = (low + high) / 2;
      if (at(x1, x2, middle) < p) low = middle;
      else high = middle;
    }
    return at(y1, y2, (low + high) / 2);
  };
}

// Old and new objects share one shape of movement, as if a single wheel were
// turning. With very different curves the newcomers catch up with the objects
// still leaving and pile on top of them.
const leaveEase = cubicBezier(0.65, 0, 0.35, 1);
// Ending above 1 carries a newcomer slightly past its place before it settles.
const enterEase = cubicBezier(0.65, 0, 0.3, 1.08);
// Text arrives fast and brakes softly, without bouncing, so it stays readable.
const titleEase = cubicBezier(0.2, 0.8, 0.2, 1);

// How far through a movement we are, from 0 (not started) to 1 (finished).
const progress = (now, start, duration) =>
  Math.min(1, Math.max(0, (now - start) / duration));

// --- Choreography ---------------------------------------------------------

// Which part of the loop are we in at scene time t?
function momentAt(t) {
  const step = Math.floor(t / CYCLE); // how many changes have been completed
  return {
    step,
    // Time since the change began; negative while the current set still rests.
    local: (t % CYCLE) - TIMING.hold,
    current: step % SETS.length,
    next: (step + 1) % SETS.length,
  };
}

// Where is one object? Returns its distance in degrees from its resting place,
// or null while it is waiting off stage.
function offsetAt(t, setIndex, slot) {
  const { local, current, next } = momentAt(t);

  if (setIndex === current) {
    const p = progress(local, slot.delay, TIMING.leave);
    return p < 1 ? -SWEEP * leaveEase(p) : null;
  }

  if (setIndex === next) {
    const p = progress(local, TIMING.enterLag + slot.delay, TIMING.enter);
    return p > 0 ? SWEEP * (1 - enterEase(p)) : null;
  }

  return null;
}

// The seal turns the same way as the objects and blends into the next colour.
function sealAt(t) {
  const { step, local, current, next } = momentAt(t);
  const eased = leaveEase(progress(local, 0, TIMING.seal));
  return {
    angle: -SEAL.turn * (step + eased),
    // Mixing in oklab keeps the halfway colour from turning muddy.
    color: `color-mix(in oklab, ${SETS[next].seal} ${(eased * 100).toFixed(2)}%, ${SETS[current].seal})`,
  };
}

// Where is one line of text? 0 is in place, -1 is one line above (gone), 1 is
// one line below (not yet arrived). Returns null while it cannot be seen.
function lineShiftAt(t, setIndex, lineIndex) {
  const { local, current, next } = momentAt(t);
  const delay = lineIndex * TIMING.titleStagger;

  if (setIndex === current) {
    const p = progress(local, delay, TIMING.titleOut);
    return p < 1 ? -leaveEase(p) : null;
  }

  if (setIndex === next) {
    const p = progress(local, TIMING.titleInStart + delay, TIMING.titleIn);
    return p > 0 ? 1 - titleEase(p) : null;
  }

  return null;
}

function pointOnOrbit(degrees) {
  const radians = (degrees * Math.PI) / 180;
  return {
    x: ORBIT.x + ORBIT.radius * Math.cos(radians),
    y: ORBIT.y + ORBIT.radius * Math.sin(radians),
  };
}

// --- Drawing --------------------------------------------------------------

const frameElement = document.querySelector('.frame');
const stage = document.querySelector('.stage');
const seal = document.querySelector('.seal');
const sealShape = seal.querySelector('path');

// A circle whose edge is a ring of small outward arcs.
function scallopPath(radius, count) {
  const point = (i) => {
    const angle = (i / count) * 2 * Math.PI;
    return `${radius * Math.cos(angle)} ${radius * Math.sin(angle)}`;
  };
  // The arc radius, compared with half the gap between two points: 1 gives
  // half circles, larger numbers give flatter bumps.
  const bump = radius * Math.sin(Math.PI / count) * 1.35;
  let path = `M ${point(0)}`;
  for (let i = 1; i <= count; i += 1) {
    path += ` A ${bump} ${bump} 0 0 1 ${point(i)}`;
  }
  return `${path} Z`;
}

// The viewBox is centred on 0 0 and leaves room for the bumps, so the shape
// turns around its own middle.
const sealHalf = SEAL.radius * 1.2;
seal.setAttribute('viewBox', `${-sealHalf} ${-sealHalf} ${sealHalf * 2} ${sealHalf * 2}`);
Object.assign(seal.style, {
  left: `${SEAL.x - sealHalf}px`,
  top: `${SEAL.y - sealHalf}px`,
  width: `${sealHalf * 2}px`,
  height: `${sealHalf * 2}px`,
});
sealShape.setAttribute('d', scallopPath(SEAL.radius, SEAL.scallops));
seal.querySelector('circle').setAttribute('r', SEAL.radius - SEAL.ringInset);

// One block of text per set, all stacked in the same place.
const titles = SETS.map((set) => {
  const block = document.createElement('div');
  block.className = 'title';
  const lines = TITLE_LINES.map((key) => {
    // The outer box clips; the inner text slides through it.
    const box = document.createElement('div');
    box.className = `line line-${key}`;
    const text = document.createElement('span');
    text.textContent = set[key];
    box.append(text);
    block.append(box);
    return text;
  });
  stage.append(block);
  return lines;
});

const objects = SETS.flatMap((set, setIndex) =>
  SLOTS.map((slot, slotIndex) => {
    const art = set.art?.[slotIndex];
    const size = art ? art.size : slot.size;
    const element = document.createElement('div');
    element.className = 'object';
    element.dataset.set = set.name;
    element.dataset.slot = slot.name;
    if (art) {
      element.innerHTML =
        `<svg viewBox="0 0 400 400"><use href="art.svg#${art.id}" ` +
        'width="400" height="400" /></svg>';
    } else {
      element.classList.add('placeholder');
      element.style.background = set.colors[slotIndex];
    }
    Object.assign(element.style, {
      width: `${size}px`,
      height: `${size}px`,
      zIndex: slot.layer,
      // The blur never changes, so the browser can reuse it while moving.
      filter: slot.blur ? `blur(${slot.blur}px)` : '',
    });
    stage.append(element);
    return { element, setIndex, slot, size };
  }),
);

function render(t) {
  const { angle, color } = sealAt(t);
  seal.style.transform = `rotate(${angle}deg)`;
  sealShape.style.fill = color;

  titles.forEach((lines, setIndex) => {
    lines.forEach((text, lineIndex) => {
      const shift = lineShiftAt(t, setIndex, lineIndex);
      text.style.visibility = shift === null ? 'hidden' : 'visible';
      // A little over 100% so that descenders clear the clipping box too.
      if (shift !== null) text.style.transform = `translateY(${shift * 110}%)`;
    });
  });

  for (const { element, setIndex, slot, size } of objects) {
    const offset = offsetAt(t, setIndex, slot);
    element.style.visibility = offset === null ? 'hidden' : 'visible';
    if (offset === null) continue;

    const { x, y } = pointOnOrbit(slot.angle + offset);
    element.style.transform =
      `translate(${x - size / 2}px, ${y - size / 2}px) ` +
      `rotate(${offset * TILT}deg)`;
  }
}

// Scale the fixed-size stage to whatever room the frame has.
new ResizeObserver(([entry]) => {
  stage.style.scale = entry.contentRect.width / STAGE_WIDTH;
}).observe(frameElement);

// --- Controls -------------------------------------------------------------

// Temporary test controls. The full control bar belongs to the anatomy module.
const clock = createClock();
const button = document.querySelector('.play-button');
const readout = document.querySelector('.readout');
const SPEEDS = { Digit1: 1, Digit2: 0.5, Digit3: 0.25, Digit4: 0.1 };

clock.subscribe(({ time, rate, playing }) => {
  render(time);
  const label = playing ? 'Pause' : 'Play';
  if (button.textContent !== label) button.textContent = label;
  const set = SETS[Math.floor(time / CYCLE) % SETS.length].name;
  readout.textContent = `${(time / 1000).toFixed(2)} s · ${rate}× · ${set}`;
});

button.addEventListener('click', () => clock.toggle());

// event.code names the physical key, so this works on any keyboard layout.
document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  if (event.code === 'Space') {
    if (event.target === button) return; // the button handles Space itself
    clock.toggle();
  } else if (event.code in SPEEDS) {
    clock.setRate(SPEEDS[event.code]);
  } else if (event.code === 'ArrowRight' || event.code === 'ArrowLeft') {
    const direction = event.code === 'ArrowRight' ? 1 : -1;
    clock.pause();
    clock.seek(clock.time + direction * (event.shiftKey ? 500 : 50));
  } else {
    return;
  }
  event.preventDefault();
});

// Viewers who ask for less motion get a still scene; Play remains their choice.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) clock.pause();
});
if (!reducedMotion.matches) clock.play();

// Handy for exploring from the browser console, e.g. clock.seek(2600)
window.clock = clock;
