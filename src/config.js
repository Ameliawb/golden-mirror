// Everything you are likely to want to change lives here.

export const CONFIG = {
  name: 'Golden Mirror',

  // Output size: Instagram portrait (4:5). Video and image both use it.
  width: 1080,
  height: 1350,

  exposureSeconds: 30,      // how long you get to draw
  developSeconds: [5, 10],  // each develop runs for a random time between these
  maxVideoSeconds: 60,      // recording stops on its own after this

  // The songs. phrases are the seconds where a voice can come in; loop is the part that repeats
  // (the whole file if left out). To add a song, add its file and a line here.
  song: {
    volume: .9,
    stems: [
      { file: 'sound/moon.mp3', phrases: [.1], loop: [.1, 7.1] },   // a 7 second excerpt
      { file: 'sound/round.mp3', phrases: [0, 9.15, 25.5] },   // a 33 second excerpt
    ],
  },

  // Order matters: the number of each effect is its uType in shaders/effects.glsl.
  effects: ['push', 'morph', 'twirl', 'melt', 'mosh'],

  // Strokes alternate: one with a single random effect, then a storm, where every dab is different.
};
