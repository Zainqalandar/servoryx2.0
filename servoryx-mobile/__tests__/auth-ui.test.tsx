import React from 'react';
import {
  act,
  fireEvent,
  renderAsync,
  screen,
  waitFor,
} from '@testing-library/react-native';
import App from '../App';
import { ApiError, send } from '../src/services/http';
import { signOut } from '../src/services/session';

jest.mock('../src/services/http', () => ({
  ...jest.requireActual('../src/services/http'),
  send: jest.fn(),
}));
const sendMock = jest.mocked(send);

test('registration validates fields and opens the authenticated Customer profile', async () => {
  const identity = {
    id: '674000000000000000000001',
    name: 'Test Customer',
    email: 'customer@example.test',
    role: 'CUSTOMER',
    createdAt: '2026-12-12T10:00:00.000Z',
  };
  sendMock.mockImplementation(async (_schema, config) => {
    if (config.url === '/auth/register')
      return {
        account: identity,
        installationId: '4efcbeb9-8e2a-4f32-b7b8-e5ce2130123d',
        refreshToken: '1'.repeat(43),
        accessToken: 'fixture-access',
        accessExpiresAt: new Date(Date.now() + 60000).toISOString(),
        refreshExpiresAt: '2030-01-01T00:00:00.000Z',
      };
    if (config.method === 'PATCH')
      return { ...identity, name: 'Updated Customer' };
    if (config.url === '/me') return identity;
    return undefined;
  });
  await renderAsync(<App />);
  fireEvent.press(
    await screen.findByRole('button', { name: 'Create an account' }),
  );
  fireEvent.press(
    await screen.findByRole('button', { name: 'Create account' }),
  );
  expect(
    await screen.findByText(/Use at least 12 characters/),
  ).toBeOnTheScreen();
  expect(sendMock).not.toHaveBeenCalled();
  fireEvent.changeText(screen.getByLabelText('Full name'), 'Test Customer');
  fireEvent.changeText(screen.getByLabelText('Email address'), identity.email);
  fireEvent.changeText(
    screen.getByLabelText('Password'),
    'disposable test password',
  );
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
  });
  fireEvent.press(await screen.findByRole('tab', { name: 'Account' }));
  expect(await screen.findByText(identity.email)).toBeOnTheScreen();
  expect(screen.queryByRole('tab', { name: 'Workspace' })).toBeNull();
  fireEvent.changeText(screen.getByLabelText('Full name'), 'Updated Customer');
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Save profile' }));
  });
  expect(await screen.findByText('Profile saved.')).toBeOnTheScreen();
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  });
  await waitFor(() =>
    expect(screen.queryByRole('tab', { name: 'Account' })).toBeNull(),
  );
  expect(
    await screen.findByRole('button', { name: 'Sign in' }),
  ).toBeOnTheScreen();
});

test('wrong credentials leave the form available and show actionable feedback', async () => {
  sendMock.mockRejectedValue(new ApiError('INVALID_CREDENTIALS', 401));
  await renderAsync(<App />);
  await screen.findByRole('button', { name: 'Sign in' });
  fireEvent.changeText(
    screen.getByLabelText('Email address'),
    'customer@example.test',
  );
  fireEvent.changeText(screen.getByLabelText('Password'), 'fixture');
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  });
  expect(
    await screen.findByText('Check your email and password and try again.'),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('tab', { name: 'Account' })).toBeNull();
  sendMock.mockResolvedValue(undefined);
  await act(async () => {
    await signOut();
  });
});
