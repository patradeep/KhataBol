/**
 * Converts a browser-recorded audio Blob (webm/opus, mp4, etc.)
 * into a 16kHz 16-bit mono PCM WAV Blob required by the Wispr Flow REST API.
 */
export async function convertAudioBlobTo16kWav(inputBlob) {
  if (inputBlob.type === 'audio/wav' || inputBlob.type === 'audio/wave') {
    return inputBlob;
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx || typeof OfflineAudioContext === 'undefined') {
    return inputBlob;
  }

  let decodeCtx = null;
  try {
    const arrayBuffer = await inputBlob.arrayBuffer();
    decodeCtx = new AudioCtx();
    const decoded = await decodeCtx.decodeAudioData(arrayBuffer);

    const targetSampleRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetSampleRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);

    const rendered = await offlineCtx.startRendering();
    const samples = rendered.getChannelData(0);
    return encodeMonoWav16Bit(samples, targetSampleRate);
  } catch {
    return inputBlob;
  } finally {
    if (decodeCtx) {
      try {
        await decodeCtx.close();
      } catch {
        // ignore
      }
    }
  }
}

function encodeMonoWav16Bit(samples, sampleRate) {
  const dataLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function writeAscii(view, offset, str) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}
