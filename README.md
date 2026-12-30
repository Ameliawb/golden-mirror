# Golden Mirror

Sci-Fi camera for everyday life. A looking device made alongside the film *TWO BODIES*.

Take a photo. For 30 seconds every stroke of your finger randomly **pushes, morphs, twirls, melts or pixel-moshes** it. Then the plate *develops*, and it never develops the same way twice: your photo turns to marble, mist, threads or facets, your strokes plough through it again, and it comes back folded: mirrored, prismed, fractal, or wrapped round the inside of a shell. Every colour comes from your own photo. You get a 1080×1350 image and a video of the whole session, both ready for Instagram.

A metatool by Amelia Winger-Bearskin · [studioamelia.com](https://studioamelia.com)

---

## Run it

It's plain HTML, CSS and JavaScript modules. No build step, no dependencies.

```sh
npx serve .        # or: python3 -m http.server
```

Open the address it prints, on your phone if you can (same Wi-Fi, use your computer's IP). It has to be served over http(s): opening `index.html` straight from disk won't load the modules or shaders.

## How it works

```
photo ─▶ 30 s of strokes ─▶ a develop nobody has seen before ─▶ readout ─▶ image + video
         effects.glsl        develop.glsl    page.js
         trace.glsl                          page.glsl
```

1. **Strokes.** Every finger movement becomes a few *dabs*. A dab is one full-screen shader pass (`shaders/effects.glsl`) that reads the image from one texture and writes the bent version into another. The two textures swap each time ("ping-pong"), so effects pile up on top of each other.
2. **Memory.** Each dab also writes into a *trace map* (`shaders/trace.glsl`): for every pixel, which effect touched it, when, and which way the finger was moving.
3. **The develop.** `src/recipe.js` picks a new recipe for every plate and avoids recent ones: what the photo turns into (*matter*), the order it comes back in (*arrival*), how it moves (*motion*), its pace, and how it folds (*leave*). `shaders/develop.glsl` runs it. One rule holds everywhere: the shader never adds a colour, it only decides where in the photo to read.
3½. **The wakes.** `src/wakes.js` runs your strokes again, wider, pushing and melting the picture. This changes the image itself.
3¾. **The fold.** The picture ends up as one mirror, four mirrors, a kaleidoscope, a fractal, a round chamber, a spiral or a prism. Your hands set it: where you worked most is where it folds, and the number of strokes is the number of folds.
4. **The readout.** `src/page.js` draws the name, plate number and date in the photo's own lightest or darkest colour; `shaders/page.glsl` lays them over the finished image.
5. **Video.** `src/recorder.js` records the canvas with `MediaRecorder` from your first touch until you save or watch it.

## Files

| File | What it does |
| --- | --- |
| `src/config.js` | Size, timings, effect list. Start here. |
| `src/main.js` | The session: home → exposing → developing → page, and the buttons |
| `src/plate.js` | The image engine: textures, the dab passes, drawing the develop and page |
| `src/demo.js` | The demo finger that shows a waiting photo can be pushed around |
| `src/fingers.js` | Turns fingers into dabs; every other stroke is a storm; records your paths |
| `src/recipe.js` | Picks a new develop for every plate, and reads your hands |
| `src/wakes.js` | Runs your strokes again during the develop |
| `src/page.js` | The readout lettering at the end |
| `src/recorder.js` | Video recording |
| `src/save.js` | Saving: share sheet on phones, download elsewhere |
| `src/song.js` | Songs from TWO BODIES, mixed new each session, recorded into the video |
| `src/desert.js` | The mirrored desert on the home screen |
| `src/gl.js` | Tiny WebGL helpers |
| `shaders/*.glsl` | All the visuals |

## Make it yours

- **Change the timer:** `exposureSeconds` and `developSeconds` in `src/config.js`.
- **Add an effect:** add its name to `effects` in `src/config.js`, add a branch with the next number in `shaders/effects.glsl` (and in `trace.glsl` if it should touch an unusual shape).
- **Add to the develop:** add a name to a list in `src/recipe.js` and a branch with the same number in `shaders/develop.glsl`.

## License

[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): fork it, change it and share it, with credit, not for money, and under this same license so it stays open. See `LICENSE`.

## Put it on your own site

It's a static site, so any static host works. On Vercel: import the repo, leave the framework as "Other" and the build command empty, deploy. To embed it in another page:

```html
<iframe src="https://YOUR-DEPLOY-URL" title="Golden Mirror"
        style="width:100%;height:100vh;border:0"
        allow="web-share; fullscreen"></iframe>
```
