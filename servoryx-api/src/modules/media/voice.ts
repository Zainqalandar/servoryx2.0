import { AppError } from '../../shared/errors';

const invalid = () =>
  new AppError(
    415,
    'INVALID_MEDIA',
    'Use a mono 16 kHz PCM16 WAV voice note between 0.5 and 120 seconds.',
  );

// Accept native WAV chunks (including iOS padding) but retain only PCM. Rebuild
// the container to drop metadata and derive the display data from the recording.
export function normalizeVoice(input: Buffer) {
  const word = (offset: number) => input.toString('latin1', offset, offset + 4);
  if (input.length > 4 * 1024 * 1024)
    throw new AppError(
      413,
      'PAYLOAD_TOO_LARGE',
      'Voice notes can be at most 4 MiB.',
    );
  if (
    input.length < 44 ||
    word(0) !== 'RIFF' ||
    word(8) !== 'WAVE' ||
    input.readUInt32LE(4) !== input.length - 8
  )
    throw invalid();
  let pcm: Buffer | undefined;
  let format = false;
  let chunks = 0;
  for (let cursor = 12; cursor < input.length; ) {
    if (++chunks > 64 || cursor + 8 > input.length) throw invalid();
    const length = input.readUInt32LE(cursor + 4);
    const start = cursor + 8;
    const end = start + length;
    if (end + (length % 2) > input.length) throw invalid();
    if (word(cursor) === 'fmt ') {
      if (
        format ||
        length < 16 ||
        input.readUInt16LE(start) !== 1 ||
        input.readUInt16LE(start + 2) !== 1 ||
        input.readUInt32LE(start + 4) !== 16000 ||
        input.readUInt32LE(start + 8) !== 32000 ||
        input.readUInt16LE(start + 12) !== 2 ||
        input.readUInt16LE(start + 14) !== 16
      )
        throw invalid();
      format = true;
    } else if (word(cursor) === 'data') {
      if (!format || pcm || length % 2 || length < 16000 || length > 3840000)
        throw invalid();
      pcm = input.subarray(start, end);
    }
    cursor = end + (length % 2);
  }
  if (!pcm) throw invalid();
  const buffer = Buffer.alloc(44 + pcm.length);
  buffer.write('RIFF');
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(16000, 24);
  buffer.writeUInt32LE(32000, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(pcm.length, 40);
  pcm.copy(buffer, 44);
  const peaks: number[] = Array(32).fill(0);
  for (let i = 0; i < pcm.length; i += 2) {
    const bin = Math.floor((i * peaks.length) / pcm.length);
    peaks[bin] = Math.max(peaks[bin]!, Math.abs(pcm.readInt16LE(i)));
  }
  const max = Math.max(1, ...peaks);
  return {
    buffer,
    mimeType: 'audio/wav',
    resourceType: 'raw',
    format: 'wav',
    voice: {
      durationMs: Math.round(pcm.length / 32),
      waveform: peaks.map(peak => Math.round(100 * Math.sqrt(peak / max))),
    },
  } as const;
}
