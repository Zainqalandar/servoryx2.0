import React from 'react';
import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { MediaUploader } from '../src/features/media/MediaUploader';
import {
  uploadMedia,
  discardMedia,
  fetchMediaTicket,
  type UploadedMedia,
} from '../src/features/media/mediaApi';
import { selectPdf } from '../src/features/media/pickers';
import { ApiError } from '../src/services/http';
import { clearSessionScope } from '../src/services/queryClient';
import { renderUI } from './support/render';

jest.mock('../src/features/media/mediaApi');
jest.mock('../src/features/media/pickers');

const upload = jest.mocked(uploadMedia);
const select = jest.mocked(selectPdf);
const preview = jest.mocked(fetchMediaTicket);
const remove = jest.mocked(discardMedia);
const file = {
  uri: 'file:///fixture.pdf',
  name: 'fixture.pdf',
  type: 'application/pdf',
  size: 1024,
};
const media: UploadedMedia = {
  ref: { assetId: 'test-asset', resourceType: 'raw', visibility: 'RESTRICTED' },
  purpose: 'VERIFICATION_DOCUMENT',
  mimeType: 'application/pdf',
  bytes: 1024,
  status: 'UPLOADED',
};
const control = (online = true) => (
  <MediaUploader
    title="Verification document"
    scope={{ purpose: 'VERIFICATION_DOCUMENT' }}
    online={online}
  />
);
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  upload.mockReset();
  select.mockReset();
  preview.mockReset();
  remove.mockReset();
  select.mockResolvedValue(file);
});

test('previews the picked file, reports progress, cancels, and retries exactly the same transfer', async () => {
  let complete: ((output: UploadedMedia) => void) | undefined;
  upload
    .mockImplementationOnce(async (_scope, _file, _key, _signal, progress) => {
      progress(62);
      return new Promise(resolve => {
        complete = resolve;
      });
    })
    .mockResolvedValueOnce(media);
  remove.mockResolvedValue(undefined);
  await renderUI(control());
  const user = userEvent.setup();
  await user.press(button('Choose PDF'));
  expect(screen.getByText('fixture.pdf')).toBeOnTheScreen();
  await user.press(button('Upload file'));
  expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({
    min: 0,
    max: 100,
    now: 62,
  });
  await user.press(button('Cancel upload'));
  expect(upload.mock.calls[0]?.[3].aborted).toBe(true);
  expect(screen.getByRole('alert')).toHaveTextContent('Upload cancelled');
  await act(async () => complete?.(media));
  expect(screen.queryByRole('button', { name: 'Open PDF' })).toBeNull();
  await user.press(button('Retry upload'));
  expect(upload.mock.calls[1]?.[2]).toBe(upload.mock.calls[0]?.[2]);
  expect(
    await screen.findByRole('button', { name: 'Open PDF' }),
  ).toBeOnTheScreen();
  await user.press(button('Remove upload'));
  expect(remove).toHaveBeenCalledWith(media.ref, expect.anything());
  expect(
    await screen.findByRole('button', { name: 'Choose PDF' }),
  ).toBeOnTheScreen();
});

test('shows upload and preview failures, with retry controls', async () => {
  upload
    .mockRejectedValueOnce(new ApiError('MEDIA_UNAVAILABLE', 503))
    .mockResolvedValueOnce(media);
  preview.mockRejectedValue(new ApiError('NOT_FOUND', 404));
  await renderUI(control());
  const user = userEvent.setup();
  await user.press(button('Choose PDF'));
  await user.press(button('Upload file'));
  expect(screen.getByRole('alert')).toHaveTextContent('Upload failed');
  expect(
    screen.getByText(/storage is temporarily unavailable/),
  ).toBeOnTheScreen();
  await user.press(button('Retry upload'));
  await user.press(await screen.findByRole('button', { name: 'Open PDF' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    /Could not open this file/,
  );
  expect(button('Retry preview')).toBeOnTheScreen();
});

test('does not send oversized local files or upload offline', async () => {
  select.mockResolvedValueOnce({ ...file, size: 11 * 1024 * 1024 });
  await renderUI(control(false));
  const user = userEvent.setup();
  await user.press(button('Choose PDF'));
  expect(
    screen.getByText('Choose a supported file within the size limit.'),
  ).toBeOnTheScreen();
  expect(upload).not.toHaveBeenCalled();
  await user.press(button('Choose another PDF'));
  expect(button('Upload file')).toBeDisabled();
});

test('session cleanup aborts transfer and clears selected document from the UI', async () => {
  upload.mockImplementation(() => new Promise(() => undefined));
  await renderUI(control());
  const user = userEvent.setup();
  await user.press(button('Choose PDF'));
  await user.press(button('Upload file'));
  await act(async () => clearSessionScope());
  await waitFor(() => expect(upload.mock.calls[0]?.[3].aborted).toBe(true));
  expect(screen.queryByText('fixture.pdf')).toBeNull();
  expect(button('Choose PDF')).toBeOnTheScreen();
});
