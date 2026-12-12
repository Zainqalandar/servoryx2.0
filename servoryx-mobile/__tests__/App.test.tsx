import React from 'react';
import { renderAsync, screen, userEvent } from '@testing-library/react-native';
import App from '../App';

test.each([
  ['Customer', ['Explore', 'Inquiries', 'Account'], 'Workspace'],
  ['Owner', ['Overview', 'Workspace', 'Inquiries', 'Account'], 'Assigned'],
  ['Manager', ['Overview', 'Assigned', 'Inquiries', 'Account'], 'Workspace'],
  ['Admin', ['Overview', 'Verification', 'Reports', 'More'], 'Inquiries'],
])(
  '%s preview exposes its own tabs without authenticating',
  async (role, tabs, excluded) => {
    const user = userEvent.setup();
    await renderAsync(<App />);
    await user.press(
      await screen.findByRole('button', { name: 'Development gallery' }),
    );
    await user.press(screen.getByRole('button', { name: `Preview ${role}` }));
    expect(
      screen.getByText('Development layout preview · no authenticated session'),
    ).toBeOnTheScreen();
    for (const tab of tabs)
      expect(screen.getByRole('tab', { name: tab })).toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: excluded })).toBeNull();
    await user.press(screen.getByRole('tab', { name: tabs[1] }));
    expect(screen.getByRole('tab', { name: tabs[1] })).toBeSelected();
    expect(
      screen.getByText('Connect your account to continue'),
    ).toBeOnTheScreen();
  },
);

test('production entry exposes no gallery or role-switching routes', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, '__DEV__')!;
  Object.defineProperty(globalThis, '__DEV__', { ...descriptor, value: false });
  try {
    await renderAsync(<App />);
    expect(
      await screen.findByRole('header', { name: 'Sign in' }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/Development gallery/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Preview/ })).toBeNull();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
  } finally {
    Object.defineProperty(globalThis, '__DEV__', descriptor);
  }
});
