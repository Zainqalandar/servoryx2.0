import React from 'react';
import { screen, userEvent } from '@testing-library/react-native';
import { GalleryScreen } from '../src/development/GalleryScreen';
import { renderUI } from './support/render';

test('gallery validation preserves input and cancelling a reset changes nothing', async () => {
  const user = userEvent.setup();
  await renderUI(<GalleryScreen onPreview={jest.fn()} />);
  await user.press(screen.getByRole('button', { name: 'Check example' }));
  expect(
    screen.getByText('Company name: Enter a name to continue.'),
  ).toBeOnTheScreen();
  await user.type(screen.getByLabelText('Company name'), 'Local example');
  await user.press(screen.getByRole('button', { name: 'Reset example' }));
  await user.press(screen.getAllByRole('button', { name: 'Close' }).at(-1)!);
  expect(screen.getByLabelText('Company name')).toHaveDisplayValue(
    'Local example',
  );
  await user.press(screen.getByRole('button', { name: 'Check example' }));
  expect(
    screen.getByText('Example input is valid. Nothing was saved.'),
  ).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: 'Reset example' }));
  await user.press(screen.getByRole('button', { name: 'Reset fields' }));
  expect(screen.getByLabelText('Company name')).toHaveDisplayValue('');
});

test('theme previews change semantically and retry stays a labelled local example', async () => {
  const user = userEvent.setup();
  await renderUI(<GalleryScreen onPreview={jest.fn()} />);
  await user.press(screen.getByRole('button', { name: 'Preview dark theme' }));
  expect(
    screen.getByRole('button', { name: 'Return to light theme' }),
  ).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: 'Try again' }));
  expect(
    screen.getByText(
      'This is a local gallery example; no network request was sent.',
    ),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(
      'Development gallery · examples only. No account or live data is connected.',
    ),
  ).toBeOnTheScreen();
});
