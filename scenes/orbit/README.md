# Orbit

**A botanist's notebook that turns its own pages.**

Three plates (spring, summer and autumn) take turns on a cream poster. Each plate holds three specimens. When it is time to change, the old specimens swing away along an invisible circle, and the new ones swing in behind them. A scalloped seal turns and changes colour behind them, and the label in the corner rolls over to the next season.

| Plate | Specimens | Seal |
| --- | --- | --- |
| I. Spring | tulip, fern & bee | pistachio sage |
| II. Summer | sunflower, lemon & butterfly | summer sky |
| III. Autumn | mushroom, acorn & maple | soft gold |

## Run it

From the root of the repository:

```bash
python3 -m http.server 4173    # on Windows: python -m http.server 4173
```

Then open http://localhost:4173/scenes/orbit/.

| Key | Action |
| --- | --- |
| Space | Play or pause |
| 1 to 4 | Speed: 1×, ½×, ¼×, ⅒× |
| ← → | Step back or forward 50 ms (hold Shift for 500 ms) |

Try ¼× first. Most of what is described below is easier to see slowly.

## How the motion works

### One hidden circle

Every specimen travels along the **same circle**. Its centre is outside the poster, to the left, and its radius is larger than the poster is tall, so you only ever see a gentle arc of it on the right.

Each specimen has a resting place on that arc, given as an angle: one high (the "near" slot), one in the middle (the "main" slot) and one low (the "side" slot). To leave, a specimen moves 130° further along the circle, which takes it well past the top edge. To arrive, a newcomer starts 130° back, below the bottom edge, and travels up into place.

Because old and new specimens share one circle and one direction, the change reads as **a single wheel turning**, not as nine separate animations.

### Staggered starts

The three objects in a set don't move at once. The near one sets off first, the main one 90 ms later and the side one 90 ms after that. Newcomers wait a further 120 ms. These small gaps give the movement a ripple, as if the wheel had a little give in it.

The near slot sets off first on purpose. Everything moves upwards, so the object at the top must clear the way before the ones below catch up with it.

### Easing

- **Leaving** uses `cubic-bezier(0.65, 0, 0.35, 1)`. It starts gently, speeds up, and slows down as it leaves the frame.
- **Arriving** uses almost the same curve, `cubic-bezier(0.65, 0, 0.3, 1.08)`. The final value above 1 carries each newcomer slightly past its place before it settles back.

The two curves are nearly identical. With very different curves, the newcomers caught up with the leaving objects and piled on top of them.

### Lean and depth

Each object leans as it travels: 60% of the angle it has moved around the circle. It looks like it is riding the wheel, without spinning like a spoke.

The near slot is drawn on top and blurred slightly, as if it were closer to the camera than the focus. The blur never changes during the movement, so the browser can draw it once and reuse it.

### The seal

The seal is a 20-scalloped circle, set partly beyond the right edge so that **the poster crops it**. Each change turns it 75° in the same direction as the specimens. 75° is not a multiple of the 18° between scallops, so the cropped outline looks a little different at every rest.

Its colour blends towards the next season over 1.5 s. The blend uses `color-mix()` in the oklab colour space, which keeps the halfway colours clean. A plain RGB mix of blue and gold passes through grey.

### The label

The three lines of the label leave upwards and arrive from below, each line 80 ms after the one above it. Each line slides inside its own clipping box, so the text appears to roll over in place. The new lines start 600 ms into the change, once the old ones are gone, and brake softly without bouncing so they stay readable.

### Timeline of one change

A full cycle is 3.8 s: 2.2 s resting, then a 1.6 s change.

```
ms into the change   0     200   400   600   800   1000  1200  1400  1600
old specimens        █████████████████████████████████████████
new specimens            ████████████████████████████████████████████
seal turn            █████████████████████████████████████████████
old label            ████████████████████
new label                              █████████████████████████████
```

## One clock for everything

Nothing in this scene reads the real time. [`clock.js`](clock.js) keeps a **scene time** that can be played, paused, slowed down or set to any moment, and [`scene.js`](scene.js) draws the scene from that time alone:

```js
clock.subscribe(({ time }) => render(time));
```

`render(t)` doesn't remember the previous frame, so any moment can be drawn in any order. Slow motion and stepping come almost for free, and the anatomy mode will rely on the same property.

## Files

| File | What it holds |
| --- | --- |
| [`index.html`](index.html) | The poster and the temporary controls |
| [`scene.css`](scene.css) | Layout, type and colours |
| [`scene.js`](scene.js) | The choreography: positions, timing and easing |
| [`clock.js`](clock.js) | The scene clock |
| [`art.svg`](art.svg) | The nine specimens, one `<symbol>` each |

All numbers worth playing with are constants at the top of `scene.js`. A set without `art` falls back to plain coloured circles, which helps when you are tuning motion before the drawings exist.

## Respectful motion

- With `prefers-reduced-motion`, the scene opens paused. It plays only if the viewer presses Play.
- When the tab is hidden, the scene stops and picks up exactly where it left off.
- Play and pause work from the keyboard.

## Credits

The technique of objects swinging in and out along one hidden circle is inspired by **Cake Couch** by Cosmin Capitanu, and by Hamzeh Ghoreyshi's [recreation of it](https://github.com/HamzehGhoreyshi/cake-couch-animation).

No code or artwork was copied from either. The theme, layout, colours, illustrations and code here are original.
