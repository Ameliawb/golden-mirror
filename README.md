# RealCam

A camera that interferes with the present.

Take a photo. For 30 seconds every stroke of your finger randomly **pushes, morphs, twirls, melts or pixel-moshes** it. Then the plate *develops*: your strokes replay in black oil-slick ooze and the finished image emerges from it, framed by the ooze. A robot readout stamps the name, plate number and date in silver lettering. You get a 1080×1350 image and a video of the whole session, both ready for Instagram.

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
photo ─▶ 30 s of strokes ─▶ emerges from the ooze ─▶ readout ─▶ image + video
         effects.glsl        develop.glsl    page.js
         trace.glsl                          page.glsl
```

1. **Strokes.** Every finger movement becomes a few *dabs*. A dab is one full-screen shader pass (`shaders/effects.glsl`) that reads the image from one texture and writes the bent version into another. The two textures swap each time ("ping-pong"), so effects pile up on top of each other.
2. **Memory.** Each dab also writes into a *trace map* (`shaders/trace.glsl`): for every pixel, which effect touched it, when, and which way the finger was moving.
3. **Develop and ending, as one.** `shaders/develop.glsl` starts with the screen covered in black ooze, its surface liquid oil-slick chrome, your original photo and what you made showing together through it, like a double exposure. Your strokes replay in order: wherever a stroke touched (read from the trace map), the picture pushes, morphs, twirls, melts or moshes from the original into what you made, and the ooze above it lights up in oil-slick colour. Meanwhile the image emerges: the ooze pulls back from the middle in a soft, uneven edge and stays as a living frame around the finished image. While it emerges, the whole picture is pulled and stretched like taffy, goes chalky and has plasma moving through it, then settles into the finished look: every dark line grows a little and the contrast goes up a touch (`finalLook`).
3½. **The light trail.** Your finger paths are recorded too. `src/trails.js` replays them as a laser (a beam from the top of the frame, a blazing point, a cross of light) that retraces each stroke, leaving a fingertip-wide pearly smear.
4. **The readout.** `src/page.js` draws the name, plate number and date in silver Big Shoulders Display; `shaders/page.glsl` lays them over a dark strip the moment the image settles, so they are always in the video. The saved image is rendered off-screen from the same shaders.
5. **Video.** `src/recorder.js` records the canvas with `MediaRecorder` from your first touch until you save or watch it.

## Files

| File | What it does |
| --- | --- |
| `src/config.js` | Size, timings, effect list. Start here. |
| `src/main.js` | The session: home → exposing → developing → page, and the buttons |
| `src/plate.js` | The image engine: textures, the dab passes, drawing the develop and page |
| `src/fingers.js` | Turns fingers into dabs; the three random modes; records your paths |
| `src/trails.js` | Replays your paths as a laser and fingertip-wide smear during the develop |
| `src/page.js` | The readout lettering at the end |
| `src/recorder.js` | Video recording |
| `src/save.js` | Saving: share sheet on phones, download elsewhere |
| `src/velvet.js` | The moving velvet behind the home screen |
| `src/gl.js` | Tiny WebGL helpers |
| `shaders/*.glsl` | All the visuals |

## Make it yours

- **Change the timer:** `exposureSeconds` and `developSeconds` in `src/config.js`.
- **Add an effect:** add its name to `effects` in `src/config.js`, add a branch with the next number in `shaders/effects.glsl` (and in `trace.glsl` if it should touch an unusual shape), and give it a replay motion in `replay()` in `shaders/develop.glsl`.
- **Change the look of the develop:** `shaders/develop.glsl`. The liquid chrome and the velvet it shares with the home screen live in `shaders/common.glsl`.
- **Change the ooze:** `shaders/develop.glsl` (`reach` sets how far the image emerges).

## License

[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): fork it, change it and share it, with credit, not for money, and under this same license so it stays open. See `LICENSE`.

## Put it on your own site

It's a static site, so any static host works. On Vercel: import the repo, leave the framework as "Other" and the build command empty, deploy. To embed it in another page:

```html
<iframe src="https://YOUR-DEPLOY-URL" title="RealCam"
        style="width:100%;height:100vh;border:0"
        allow="web-share; fullscreen"></iframe>
```
