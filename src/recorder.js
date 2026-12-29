// Records the plate canvas as a video with MediaRecorder.
// iPhone Safari gives MP4; most other browsers give WebM.

const WITH_SOUND = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const TYPES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

export function canRecord(canvas) {
  return !!(window.MediaRecorder && canvas.captureStream);
}

export function startRecording(canvas, sound) {
  const type = (sound ? WITH_SOUND : TYPES).find(t => MediaRecorder.isTypeSupported(t)) || '';
  const stream = canvas.captureStream(30);
  if (sound) stream.addTrack(sound);
  const recorder = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 9e6, audioBitsPerSecond: 192e3 } : {});
  const chunks = [];
  recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };

  const finished = new Promise(resolve => {
    recorder.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      const mime = recorder.mimeType || type || 'video/webm';
      resolve(chunks.length ? { blob: new Blob(chunks, { type: mime }), ext: mime.includes('mp4') ? 'mp4' : 'webm' } : null);
    };
  });
  recorder.start(250);
  const started = performance.now();

  return {
    get seconds() { return (performance.now() - started) / 1000; },
    get recording() { return recorder.state === 'recording'; },
    stop() { if (recorder.state !== 'inactive') recorder.stop(); return finished; },
  };
}
