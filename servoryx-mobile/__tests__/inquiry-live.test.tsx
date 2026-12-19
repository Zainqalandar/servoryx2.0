import React from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderUI } from './support/render';
import { Conversation } from '../src/features/inquiries/Conversation';
import { openInquiryConnection } from '../src/features/inquiries/liveConnection';
import type { Inquiry, Message } from '../src/features/inquiries/inquiryApi';
import { inquiryKeys } from '../src/features/inquiries/queries';
import { queryClient } from '../src/services/queryClient';
import { authorized, useSession } from '../src/services/session';

jest.mock('../src/services/session', () => ({
  ...jest.requireActual('../src/services/session'),
  authorized: jest.fn(),
  restoreSession: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../src/features/inquiries/liveConnection', () => ({
  openInquiryConnection: jest.fn(),
}));

const id = (digit: string) => digit.repeat(24);
const stack = createNativeStackNavigator<{ Thread: undefined }>();
const account = id('a');
const scope = inquiryKeys(account, 'CUSTOMER');
const row: Inquiry = {
  id: id('1'),
  customerId: account,
  companyId: id('2'),
  businessId: id('3'),
  branchId: id('4'),
  serviceId: id('5'),
  branchServiceId: id('6'),
  createdAt: '2026-12-14T04:00:00.000Z',
  offering: {
    companyName: 'Live fixture company',
    businessName: 'Plumbing',
    branchName: 'Test branch',
    serviceName: 'Pipe inspection',
    price: { amount: '0.00', currencyCode: 'PKR' },
  },
};
const message = (digit: string, body: string): Message => ({
  id: id(digit),
  inquiryId: row.id,
  createdAt: '2026-12-14T04:00:00.000Z',
  senderId: id('b'),
  senderSide: 'COMPANY',
  body,
  kind: 'TEXT',
  attachments: [],
  quotation: null,
});
const opening = message('7', 'Initial saved reply');
const live = message('8', 'Live saved reply');
const missed = message('9', 'Saved while the app was inactive');
const olderGap = message('0', 'Second page of recovered history');
const page = (
  items: Message[],
  syncCursor: string | null,
  nextCursor: string | null = null,
) => ({
  items,
  syncCursor,
  page: { limit: 50, hasMore: !!nextCursor, nextCursor },
});
const route = '/inquiries/' + row.id;

test('deduplicates live deliveries, closes on background, recovers REST pages from the saved checkpoint and clears denied data', async () => {
  useSession.setState({
    session: { state: 'active', role: 'CUSTOMER', accountId: account },
    online: true,
  });
  const lifecycle = new Set<(state: AppStateStatus) => void>();
  const spy = jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((type, listener) => {
      if (type === 'change')
        lifecycle.add(listener as (state: AppStateStatus) => void);
      return {
        remove: () => {
          lifecycle.delete(listener as (state: AppStateStatus) => void);
        },
      };
    });
  const events: Parameters<typeof openInquiryConnection>[1][] = [];
  const stop = jest.fn();
  jest.mocked(openInquiryConnection).mockImplementation((_, callbacks) => {
    events.push(callbacks);
    return stop;
  });
  const cursors: string[] = [];
  const reads: string[] = [];
  let available = false;
  jest.mocked(authorized).mockImplementation(async (schema, config) => {
    if (config.url === route) return schema.parse(row);
    if (config.url === route + '/read') {
      reads.push(config.data.messageId);
      return schema.parse({ recorded: true });
    }
    if (config.url === route + '/timeline')
      return schema.parse({
        ...page([], 'checkpoint'),
        items: [
          {
            inquiry: row,
            message: opening,
            unread: 0,
            staff: null,
            first: false,
            available: true,
            image: null,
            identity: {
              ...row.offering,
              city: 'Karachi',
              verified: true,
              logo: null,
              businessType: 'PLUMBING',
              customerName: null,
            },
          },
        ],
      });
    if (config.url === route + '/messages') {
      if (!config.params.after)
        return schema.parse(page([opening], 'checkpoint'));
      const after = config.params.after as string;
      cursors.push(after);
      if (!available || after === 'final_checkpoint')
        return schema.parse(page([], null));
      if (after === 'checkpoint')
        return schema.parse(
          page([live, missed], 'next_checkpoint', 'next_checkpoint'),
        );
      if (after === 'next_checkpoint')
        return schema.parse(page([olderGap], 'final_checkpoint'));
    }
    throw new Error('Unexpected fixture request');
  });
  const onDenied = jest.fn();
  try {
    await renderUI(
      <NavigationContainer>
        <stack.Navigator
          screenOptions={{ headerShown: false, animation: 'none' }}
        >
          <stack.Screen name="Thread">
            {() => (
              <Conversation
                id={row.id}
                back={() => {}}
                access={{ key: scope, role: 'CUSTOMER', onDenied }}
              />
            )}
          </stack.Screen>
        </stack.Navigator>
      </NavigationContainer>,
    );
    expect(
      await screen.findByText(opening.body!, {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
    await waitFor(() => expect(events).toHaveLength(1));
    await fireEvent(
      screen.getByTestId('inquiry-messages'),
      'viewableItemsChanged',
      {
        viewableItems: [{ index: 0 }],
        changed: [],
      },
    );
    await waitFor(() => expect(reads).toEqual([opening.id]));
    await act(async () => {
      events[0]!.joined();
      events[0]!.message(live);
      events[0]!.message(live);
    });
    expect(
      await screen.findByText(live.body!, {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
    expect(screen.getAllByText(live.body!)).toHaveLength(1);
    // A live prepend can leave the same row index in view on Android.
    await waitFor(() => expect(reads).toEqual([opening.id, live.id]));
    await act(async () => {
      lifecycle.forEach(listener => listener('background'));
      events[0]!.message(missed);
    });
    expect(stop).toHaveBeenCalled();
    expect(screen.queryByText(missed.body!)).toBeNull();

    available = true;
    await act(async () => {
      lifecycle.forEach(listener => listener('active'));
    });
    await waitFor(() => expect(events).toHaveLength(2));
    await act(async () => events[1]!.joined());
    expect(
      await screen.findByText(missed.body!, {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
    expect(
      await screen.findByText(olderGap.body!, {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
    expect(screen.getAllByText(live.body!)).toHaveLength(1);
    expect(cursors).toContain('checkpoint');
    expect(cursors).toContain('next_checkpoint');
    await waitFor(() => expect(reads.at(-1)).toBe(missed.id));

    await act(async () => events[1]!.denied());
    expect(
      await screen.findByText('Conversation unavailable'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(live.body!)).toBeNull();
    await waitFor(() =>
      expect(queryClient.getQueriesData({ queryKey: scope })).toHaveLength(0),
    );
    expect(onDenied).toHaveBeenCalled();
  } finally {
    spy.mockRestore();
    queryClient.clear();
  }
});
