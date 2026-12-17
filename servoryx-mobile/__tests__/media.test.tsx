import React from 'react';
import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { MediaUploader } from '../src/features/media/MediaUploader';
import {
  uploadMedia,
  discardMedia,
  fetchMediaTicket,
  isSupportedPhoto,
  type UploadedMedia,
} from '../src/features/media/mediaApi';
import { selectPdf, selectPhoto } from '../src/features/media/pickers';
import { ApiError } from '../src/services/http';
import { clearSessionScope } from '../src/services/queryClient';
import { renderUI } from './support/render';

jest.mock('../src/features/media/mediaApi');
jest.mock('../src/features/media/pickers');

const upload = jest.mocked(uploadMedia);
const select = jest.mocked(selectPdf);
const photo = jest.mocked(selectPhoto);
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
  photo.mockReset();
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
  await user.press(button('Add a document'));
  await user.press(button('Choose PDF'));
  expect(
    screen.getByRole('header', { name: 'Review your file' }),
  ).toBeOnTheScreen();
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
  expect(screen.getByLabelText('Selection kept')).toBeOnTheScreen();
  await act(async () => complete?.(media));
  expect(screen.queryByRole('button', { name: 'Open PDF' })).toBeNull();
  await user.press(button('Retry upload'));
  expect(upload.mock.calls[1]?.[2]).toBe(upload.mock.calls[0]?.[2]);
  expect(
    await screen.findByRole('button', { name: 'Open PDF' }),
  ).toBeOnTheScreen();
  expect(screen.getByText('Document uploaded')).toBeOnTheScreen();
  await user.press(button('Remove staged file'));
  expect(remove).toHaveBeenCalledWith(media.ref, expect.anything());
  expect(
    await screen.findByRole('button', { name: 'Choose PDF' }),
  ).toBeOnTheScreen();
});

test('shows upload and preview failures, with retry controls', async () => {
  upload
    .mockRejectedValueOnce(new ApiError('MEDIA_UNAVAILABLE', 503))
    .mockResolvedValueOnce(media);
  const ticket = {
    url: 'https://example.invalid/test-document.pdf',
    mimeType: 'application/pdf',
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  } as const;
  preview
    .mockRejectedValueOnce(new ApiError('NOT_FOUND', 404))
    .mockResolvedValueOnce(ticket);
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await renderUI(control());
  const user = userEvent.setup();
  await user.press(button('Add a document'));
  await user.press(button('Choose PDF'));
  await user.press(button('Upload file'));
  expect(screen.getByRole('alert')).toHaveTextContent('Upload failed');
  expect(
    screen.getByText(/storage is temporarily unavailable/),
  ).toBeOnTheScreen();
  await user.press(button('Retry upload'));
  expect(preview).not.toHaveBeenCalled();
  await user.press(await screen.findByRole('button', { name: 'Open PDF' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    /Could not open this file/,
  );
  expect(open).not.toHaveBeenCalled();
  await user.press(button('Retry preview'));
  expect(preview).toHaveBeenLastCalledWith(media.ref, expect.anything(), false);
  expect(open).toHaveBeenCalledWith(ticket.url);
  open.mockRestore();
});

test('does not send oversized local files or upload offline', async () => {
  select.mockResolvedValueOnce({ ...file, size: 11 * 1024 * 1024 });
  await renderUI(control(false));
  const user = userEvent.setup();
  await user.press(button('Add a document'));
  await user.press(button('Choose PDF'));
  expect(
    screen.getByText('Choose a supported file within the size limit.'),
  ).toBeOnTheScreen();
  expect(upload).not.toHaveBeenCalled();
  await user.press(button('Choose new PDF'));
  expect(button('Upload file')).toBeDisabled();
});

test('connection failure keeps the file available for retry or replacement', async () => {
  upload.mockRejectedValueOnce(new ApiError('NETWORK'));
  await renderUI(control());
  const user = userEvent.setup();
  await user.press(button('Add a document'));
  await user.press(button('Choose PDF'));
  await user.press(button('Upload file'));
  expect(screen.getByText('Check your connection')).toBeOnTheScreen();
  expect(screen.getByText(file.name)).toBeOnTheScreen();
  expect(button('Retry upload')).toBeEnabled();
  expect(button('Choose new PDF')).toBeEnabled();
  expect(button('Choose new photo')).toBeEnabled();
});

test('session cleanup aborts transfer and clears selected document from the UI', async () => {
  upload.mockImplementation(() => new Promise(() => undefined));
  await renderUI(control());
  const user = userEvent.setup();
  await user.press(button('Add a document'));
  await user.press(button('Choose PDF'));
  await user.press(button('Upload file'));
  await act(async () => clearSessionScope());
  await waitFor(() => expect(upload.mock.calls[0]?.[3].aborted).toBe(true));
  expect(screen.queryByText('fixture.pdf')).toBeNull();
  expect(button('Add a document')).toBeOnTheScreen();
});

test('catalogue review shows the actual photo and does not publish it on upload', async () => {
  const picked = {
    uri: 'file:///picked.jpg',
    name: 'picked.jpg',
    size: 798720,
    type: 'image/jpeg',
  };
  const scope = {
    purpose: 'SERVICE_IMAGE',
    businessId: 'test-business',
  } as const;
  const staged = {
    ...media,
    purpose: scope.purpose,
    ref: { ...media.ref, resourceType: 'image', visibility: 'PUBLIC' },
    mimeType: 'image/webp',
  } satisfies UploadedMedia;
  const onChange = jest.fn();
  photo.mockResolvedValueOnce(picked).mockResolvedValueOnce(undefined);
  jest.mocked(isSupportedPhoto).mockReturnValue(true);
  upload.mockResolvedValueOnce(staged);
  await renderUI(
    <MediaUploader
      scope={scope}
      title="Service image"
      serviceName="Kitchen mixer replacement"
      online
      onChange={onChange}
    />,
  );

  const user = userEvent.setup();
  await user.press(button('Choose service image'));
  await user.press(button('Choose photo'));
  expect(screen.getByText('Kitchen mixer replacement')).toBeOnTheScreen();
  expect(screen.getByLabelText('Selected photo preview')).toHaveProp('source', {
    uri: picked.uri,
  });
  expect(screen.getByText('JPEG · 780 KiB')).toBeOnTheScreen();
  expect(
    screen.getByText(
      'This photo becomes public when the listing is published.',
    ),
  ).toBeOnTheScreen();
  await user.press(button('Choose another image'));
  expect(screen.getByText(picked.name)).toBeOnTheScreen();
  expect(onChange).not.toHaveBeenCalled();
  await user.press(button('Upload image'));
  expect(upload).toHaveBeenCalledWith(
    scope,
    picked,
    expect.any(String),
    expect.anything(),
    expect.any(Function),
  );
  expect(onChange).toHaveBeenCalledWith(staged);
  await user.press(button('Done'));
  expect(button('View staged image')).toBeOnTheScreen();
});
