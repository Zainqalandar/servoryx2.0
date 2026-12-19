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
jest.mock('../src/features/media/pickers', () => ({
  ...jest.requireActual('../src/features/media/pickers'),
  selectPhoto: jest.fn(async () => ({
    uri: 'file:///fixture-photo.jpg',
    name: 'fixture.jpg',
    type: 'image/jpeg',
  })),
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
    if (
      config.url === '/public/explore/feed/branches' ||
      config.url === '/public/explore/feed/services'
    )
      return _schema.parse({
        items: [],
        page: { limit: config.params.limit ?? 12, hasMore: false, nextCursor: null },
      });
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
  expect(await screen.findByText('No matching services')).toBeOnTheScreen();
  fireEvent.press(await screen.findByRole('tab', { name: 'Account' }));
  expect(await screen.findByText(identity.email)).toBeOnTheScreen();
  expect(screen.queryByRole('tab', { name: 'Workspace' })).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }));
  fireEvent.changeText(screen.getByLabelText('Full name'), 'Updated Customer');
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Save profile' }));
  });
  expect(await screen.findByText('Profile saved.')).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Back to account' }));
  expect(await screen.findByText('Updated Customer')).toBeOnTheScreen();
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Use dark theme' }));
  });
  expect(
    screen.getByRole('button', { name: 'Use light theme' }),
  ).toBeOnTheScreen();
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

test('Customer can retry a photo save and change password from Account', async () => {
  let profile = {
    id: '674000000000000000000009',
    name: 'Another Customer',
    email: 'account@example.test',
    role: 'CUSTOMER',
    createdAt: '2026-12-12T10:00:00.000Z',
  };
  const photo = {
    assetId: 'photo-fixture',
    resourceType: 'image',
    visibility: 'RESTRICTED',
  };
  let photoAttempts = 0;
  let passwordAttempts = 0;
  sendMock.mockImplementation(async (_schema, config) => {
    switch (config.url) {
      case '/auth/login':
        return {
          account: profile,
          installationId: '4efcbeb9-8e2a-4f32-b7b8-e5ce2130123d',
          refreshToken: '1'.repeat(43),
          accessToken: 'fixture-access',
          accessExpiresAt: new Date(Date.now() + 60000).toISOString(),
          refreshExpiresAt: '2030-01-01T00:00:00.000Z',
        };
      case '/me':
        return profile;
      case '/media':
        return { ref: photo };
      case '/me/photo':
        if (++photoAttempts === 1) throw new ApiError('NETWORK');
        profile = Object.assign(profile, { photo });
        return profile;
      case '/media/photo-fixture/access':
        return {
          url: 'https://api.cloudinary.com/v1_1/fixture/image/download?signature=fixture',
        };
      case '/me/password':
        if (++passwordAttempts === 1)
          throw new ApiError('CURRENT_PASSWORD_INCORRECT', 400);
        return undefined;
      default:
        return undefined;
    }
  });
  await renderAsync(<App />);
  await screen.findByRole('button', { name: 'Sign in' });
  fireEvent.changeText(screen.getByLabelText('Email address'), profile.email);
  fireEvent.changeText(
    screen.getByLabelText('Password'),
    'initial fixture password',
  );
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  });
  fireEvent.press(await screen.findByRole('tab', { name: 'Account' }));
  fireEvent.press(await screen.findByRole('button', { name: 'Change photo' }));
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Choose photo' }));
  });
  expect(screen.getByLabelText('Selected profile photo')).toBeOnTheScreen();
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Save photo' }));
  });
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Retry save' }));
  });
  expect(await screen.findByText('Profile photo saved.')).toBeOnTheScreen();
  expect(
    sendMock.mock.calls.filter(([, config]) => config.url === '/media'),
  ).toHaveLength(1);
  fireEvent.press(screen.getByRole('button', { name: 'Back to account' }));
  expect(await screen.findByLabelText('Profile photo')).toBeOnTheScreen();

  fireEvent.press(screen.getByRole('button', { name: 'Change password' }));
  fireEvent.changeText(
    screen.getByLabelText('Current password'),
    'wrong fixture password',
  );
  fireEvent.changeText(
    screen.getByLabelText('New password'),
    'replacement fixture password',
  );
  fireEvent.changeText(
    screen.getByLabelText('Confirm password'),
    'mismatched password',
  );
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Update password' }));
  });
  expect(await screen.findByText(/Passwords must match/)).toBeOnTheScreen();
  expect(passwordAttempts).toBe(0);
  fireEvent.changeText(
    screen.getByLabelText('Confirm password'),
    'replacement fixture password',
  );
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Update password' }));
  });
  expect(
    await screen.findByText(/Current password is incorrect/),
  ).toBeOnTheScreen();
  fireEvent.changeText(
    screen.getByLabelText('Current password'),
    'initial fixture password',
  );
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Update password' }));
  });
  expect(
    await screen.findByText(
      'Password updated. Sign in with your new password.',
    ),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('tab', { name: 'Account' })).toBeNull();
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
