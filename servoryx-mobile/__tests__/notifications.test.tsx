import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AppNavigator } from '../src/app/AppNavigator';
import {
  notificationApi,
  type Notice,
} from '../src/features/notifications/api';
import {
  enablePush,
  listenForPush,
  pushState,
} from '../src/features/notifications/push';
import { ApiError } from '../src/services/http';
import { queryClient } from '../src/services/queryClient';
import { useSession } from '../src/services/session';
import { renderUI } from './support/render';

jest.mock('../src/services/session', () => ({
  ...jest.requireActual('../src/services/session'),
  currentAccount: jest.fn().mockResolvedValue(null),
  restoreSession: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../src/features/notifications/api', () => ({
  ...jest.requireActual('../src/features/notifications/api'),
  notificationApi: { list: jest.fn(), read: jest.fn(), detail: jest.fn() },
}));
jest.mock('../src/features/notifications/push', () => ({
  enablePush: jest.fn(),
  disablePush: jest.fn(),
  listenForPush: jest.fn(),
  maintainPush: jest.fn(() => () => {}),
  pushState: jest.fn(),
  releasePushToken: jest.fn(),
}));
jest.mock('../src/app/navigation/ShellNavigators', () => ({
  CustomerNavigator: function TestShell() {
    const { Button } = require('../src/components/Button');
    const {
      notificationNavigation,
    } = require('../src/features/notifications/navigation');
    return (
      <Button
        label="Open history"
        onPress={() => notificationNavigation.navigate('Notifications')}
      />
    );
  },
}));

const notice: Notice = {
  id: 'a'.repeat(24),
  title: 'Company access changed',
  createdAt: '2026-12-14T04:00:00.000Z',
  readAt: null,
  destination: { kind: 'ACCOUNT' },
};
let pushTap: (id: string) => void;
beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  useSession.setState({
    session: { state: 'active', role: 'CUSTOMER', accountId: 'b'.repeat(24) },
    online: true,
  });
  jest.mocked(listenForPush).mockImplementation(open => {
    pushTap = open;
    return () => {};
  });
  jest.mocked(pushState).mockResolvedValue('OFF');
  jest.mocked(notificationApi.list).mockImplementation(async (_, unread) => ({
    items: !unread ? [notice] : [],
    page: { limit: 50, hasMore: false, nextCursor: null },
  }));
});

test('history remains usable when alert permission is denied and read waits for the API', async () => {
  jest.mocked(enablePush).mockResolvedValue('DENIED');
  const readNotice = { ...notice, readAt: notice.createdAt };
  jest.mocked(notificationApi.read).mockResolvedValue(readNotice);
  jest.mocked(notificationApi.detail).mockResolvedValue(readNotice);
  await renderUI(<AppNavigator />);
  fireEvent.press(await screen.findByRole('button', { name: 'Open history' }));
  fireEvent.press(
    await screen.findByRole('button', { name: 'Enable device alerts' }),
  );
  expect(await screen.findByText(/updates still appear here/)).toBeTruthy();
  fireEvent.press(
    await screen.findByRole('button', { name: 'Open Company access changed' }),
  );
  expect(
    await screen.findByText(/Review your current company assignments/),
  ).toBeTruthy();
  expect(notificationApi.read).toHaveBeenCalledWith(
    notice.id,
    expect.anything(),
  );
  expect(notificationApi.detail).toHaveBeenCalledWith(
    notice.id,
    expect.anything(),
  );
});

test('push tap rechecks access, shows revoked state, and never opens a denied destination', async () => {
  jest.mocked(pushState).mockResolvedValue('UNAVAILABLE');
  jest
    .mocked(notificationApi.read)
    .mockRejectedValue(new ApiError('NOT_FOUND', 404));
  await renderUI(<AppNavigator />);
  await act(async () => {
    pushTap(notice.id);
  });
  expect(await screen.findByText('Update unavailable')).toBeTruthy();
  expect(await screen.findByText(/aren’t configured/)).toBeTruthy();
  expect(notificationApi.detail).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole('button', { name: 'Show unread only' }));
  await waitFor(() =>
    expect(screen.getByText('No unread notifications')).toBeTruthy(),
  );
});
