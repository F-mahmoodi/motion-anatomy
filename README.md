# Motion Anatomy

**Animated scenes you can take apart.**

Each scene in this collection is a small, polished piece of interface motion: a product showcase, a card stack, a menu. Every scene comes with an **anatomy mode** that shows how it works:

- **Hidden geometry:** the invisible circles, paths and pivot points that elements move along
- **Timeline:** scrub through the choreography and see exactly when each element starts and stops
- **Slow motion:** play the scene at ¼ or ⅒ speed
- **Layers:** switch parts of the scene off one by one
- **Motion trails:** see the path every element has travelled

Everything is plain HTML, CSS and JavaScript, with no frameworks, no build step and no dependencies. Open a scene, read its source, take it apart.

> 🚧 **Status: early work in progress.** The first scene, Orbit, is playable. Its anatomy mode is being built.

## Why

Collections of single effects already exist: a letter that falls, a button that grows. This project is about **choreography**: several elements moving together so the whole feels like one thing. That is the hard part of motion design, and the part a screen recording can't teach.

## Scenes

| Scene | Status |
| --- | --- |
| [Orbit](scenes/orbit/): specimens swing in and out along one hidden circle | scene done, anatomy mode in progress |

## Run locally

```bash
python3 -m http.server 4173    # on Windows: python -m http.server 4173
```

Then open http://localhost:4173/scenes/orbit/.

## Principles

- **No dependencies.** Each scene runs from its own folder.
- **Readable source.** Code written to be read and learned from.
- **Original artwork.** Inspirations are credited. Artwork and designs from others are never copied.
- **Respectful motion.** Every scene honours `prefers-reduced-motion`, pauses when the tab is hidden, and can be paused by the viewer.

## License

MIT © Farnaz Mahmoodi
