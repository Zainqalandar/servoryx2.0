import { Worker } from 'node:worker_threads';
import sharp from 'sharp';
import { normalizeVoice } from './voice';
import { AppError } from '../../shared/errors';
import { documentLimit, imageLimit, type UploadInput } from './contracts';

const invalid = () =>
  new AppError(
    415,
    'INVALID_MEDIA',
    'Select a valid JPEG, PNG, WebP or permitted PDF file.',
  );

async function verifyPdf(bytes: Buffer) {
  if (
    bytes.subarray(0, 5).toString() !== '%PDF-' ||
    !/%%EOF[\t\r\n ]*$/.test(bytes.subarray(-64).toString())
  )
    throw invalid();
  // Keep PDF parser CPU/memory bounded and return no document content to the API.
  const source = `
    const { parentPort, workerData } = require('node:worker_threads');
    const { PDFDocument, PDFName, PDFDict, PDFArray, PDFStream, ParseSpeeds } = require(workerData.library);
    const denied = new Set(['JavaScript', 'JS', 'OpenAction', 'AA', 'Launch', 'EmbeddedFiles',
      'EmbeddedFile', 'RichMedia', 'FileAttachment', 'Movie', 'Sound', 'Rendition', '3D', 'XFA', 'AcroForm', 'SubmitForm', 'ImportData', 'GoToR', 'GoToE']);
    async function check() {
      const pdf = await PDFDocument.load(workerData.bytes, {
        updateMetadata: false, throwOnInvalidObject: true, parseSpeed: ParseSpeeds.Fast,
      });
      const count = pdf.getPageCount();
      if (count < 1 || count > 30) return false;
      const stack = pdf.context.enumerateIndirectObjects().map(([, object]) => object);
      let visited = 0;
      while (stack.length) {
        if (++visited > 120000) return false;
        const object = stack.pop();
        if (object instanceof PDFName && denied.has(object.decodeText())) return false;
        if (object instanceof PDFStream) stack.push(object.dict);
        if (object instanceof PDFDict) for (const [key, value] of object.entries()) stack.push(key, value);
        if (object instanceof PDFArray) for (let i = 0; i < object.size(); i++) stack.push(object.get(i));
      }
      return true;
    }
    check().then(value => parentPort.postMessage(value), () => parentPort.postMessage(false));
  `;
  const valid = await new Promise<boolean>(resolve => {
    const worker = new Worker(source, {
      eval: true,
      // The parser is plain CommonJS and does not need server or test preloads.
      execArgv: [],
      workerData: { library: require.resolve('pdf-lib'), bytes },
      resourceLimits: { maxOldGenerationSizeMb: 96, stackSizeMb: 4 },
    });
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(deadline);
      void worker.terminate();
      resolve(ok);
    };
    const deadline = setTimeout(() => finish(false), 3500);
    worker.once('message', value => finish(value === true));
    worker.once('error', () => finish(false));
    worker.once('exit', () => finish(false));
  });
  if (!valid) throw invalid();
}

export async function validateContent(
  file: Express.Multer.File,
  purpose: UploadInput['purpose'],
) {
  if (purpose === 'CHAT_VOICE') {
    if (!['audio/wav', 'audio/x-wav'].includes(file.mimetype))
      throw new AppError(415, 'INVALID_MEDIA', 'Select a WAV voice note.');
    return normalizeVoice(file.buffer);
  }
  if (file.mimetype === 'application/pdf') {
    if (purpose !== 'VERIFICATION_DOCUMENT') throw invalid();
    if (file.size > documentLimit)
      throw new AppError(
        413,
        'PAYLOAD_TOO_LARGE',
        'PDF files can be at most 10 MiB.',
      );
    await verifyPdf(file.buffer);
    return {
      buffer: file.buffer,
      mimeType: 'application/pdf',
      resourceType: 'raw',
      format: 'pdf',
    } as const;
  }
  if (file.size > imageLimit)
    throw new AppError(
      413,
      'PAYLOAD_TOO_LARGE',
      'Images can be at most 5 MiB.',
    );
  const types = {
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
  } as const;
  try {
    const image = sharp(file.buffer, {
      failOn: 'warning',
      limitInputPixels: 24_000_000,
      sequentialRead: true,
    });
    const metadata = await image.metadata();
    const format = metadata.format as keyof typeof types;
    if (
      types[format] !== file.mimetype ||
      (metadata.pages ?? 1) !== 1 ||
      !metadata.width ||
      !metadata.height
    )
      throw invalid();
    // Decode the entire image, apply orientation, and discard EXIF/GPS and trailing content.
    const normalized = await image
      .rotate()
      .resize({
        width: 2560,
        height: 2560,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 86 })
      .toBuffer();
    if (normalized.length > imageLimit) throw invalid();
    return {
      buffer: normalized,
      mimeType: 'image/webp',
      resourceType: 'image',
      format: 'webp',
    } as const;
  } catch {
    throw invalid();
  }
}
