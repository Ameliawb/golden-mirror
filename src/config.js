// Everything you are likely to want to change lives here.

export const CONFIG = {
  name: 'RealCam',

  // Output size: Instagram portrait (4:5). Video and image both use it.
  width: 1080,
  height: 1350,

  exposureSeconds: 30,      // how long you get to draw
  developSeconds: 5,        // how long the develop runs
  maxVideoSeconds: 60,      // recording stops on its own after this

  // Order matters: the number of each effect is its uType in shaders/effects.glsl.
  effects: ['push', 'morph', 'twirl', 'melt', 'mosh'],

  // How strokes pick effects (chosen on the home screen).
  randomModes: {
    stroke: 'Each stroke',  // a new random effect every time a finger touches down
    shift: 'Shifting',      // the effect changes every 1.5–3 s, even mid-stroke
    storm: 'Storm',         // every dab of every stroke is a different effect
  },
};
