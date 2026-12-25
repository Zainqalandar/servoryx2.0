import React from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderUI } from './support/render';
import { Conversation } from '../src/features/inquiries/Conversation';
import { openInquiryConnection } from '../src/features/inquiries/liveConnection';
import type { Inquiry, Message } from '../src/features/inquiries/inquiryApi';
import { useMessageUpdates } from '../src/features/inquiries/MessageBadge';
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
const timelineEntry = (saved: Message) => ({
  inquiry: row,
  message: saved,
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
});

function thread(onDenied?: () => void) {
  return (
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
    </NavigationContainer>
  );
}

const lifecycle = new Set<(state: AppStateStatus) => void>();
beforeEach(() => {
  useSession.setState({
    session: { state: 'active', role: 'CUSTOMER', accountId: account },
    online: true,
  });
  lifecycle.clear();
  jest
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
});

test('deduplicates live deliveries, closes on background, recovers REST pages from the saved checkpoint and clears denied data', async () => {
  const events: Parameters<typeof openInquiryConnection>[1][] = [];
  const stop = jest.fn();
  jest.mocked(openInquiryConnection).mockImplementation((_, callbacks) => {
    events.push(callbacks);
    return stop;
  });
  const cursors: string[] = [];
  const reads: string[] = [];
  const deliveries: string[] = [];
  let available = false;
  jest.mocked(authorized).mockImplementation(async (schema, config) => {
    if (config.url === route) return schema.parse(row);
    if (config.url === route + '/read') {
      (config.data.status === 'DELIVERED' ? deliveries : reads).push(
        config.data.messageId,
      );
      return schema.parse({ recorded: true });
    }
    if (config.url === route + '/timeline')
      return schema.parse({
        ...page([], 'checkpoint'),
        items: [timelineEntry(opening)],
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
    await renderUI(thread(onDenied));
    expect(
      await screen.findByText(opening.body!, {}, { timeout: 5000 }),
    ).toBeOnTheScreen();
    await waitFor(() => expect(events).toHaveLength(1));
    await waitFor(() => expect(deliveries).toEqual([opening.id]));
    expect(reads).toEqual([]);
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
    queryClient.clear();
  }
});

test('updates outgoing ticks after receipt events without a bottom refresh indicator', async () => {
  let events: Parameters<typeof openInquiryConnection>[1] | undefined;
  jest.mocked(openInquiryConnection).mockImplementation((_, callbacks) => {
    events = callbacks;
    return () => {};
  });
  const outgoing: Message = {
    ...opening,
    senderSide: 'CUSTOMER',
    senderId: account,
  };
  let receipt = 'SENT';
  let release: (() => void) | undefined;
  jest.mocked(authorized).mockImplementation(async (schema, config) => {
    if (config.url === route) return schema.parse(row);
    if (config.url === route + '/messages') return schema.parse(page([], null));
    if (config.url === route + '/timeline') {
      if (receipt === 'DELIVERED')
        await new Promise<void>(resolve => {
          release = resolve;
        });
      return schema.parse({
        ...page([], 'checkpoint'),
        items: [{ ...timelineEntry(outgoing), receipt }],
      });
    }
    throw new Error('Unexpected fixture request');
  });
  try {
    await renderUI(thread());
    expect(await screen.findByLabelText('Sent')).toBeOnTheScreen();
    await waitFor(() => expect(events).toBeDefined());
    receipt = 'DELIVERED';
    await act(async () => events?.receiptChanged?.());
    await waitFor(() => expect(release).toBeDefined());
    expect(screen.getByTestId('inquiry-messages').props.refreshing).toBe(false);
    await act(async () => release?.());
    expect(await screen.findByLabelText('Delivered')).toBeOnTheScreen();
    receipt = 'SEEN';
    await act(async () => events?.receiptChanged?.());
    expect(await screen.findByLabelText('Seen')).toBeOnTheScreen();
  } finally {
    queryClient.clear();
  }
});

test('socket receipts update saved and live messages without a GET and cannot regress or cross discussions', async () => {
  let socket: Parameters<typeof openInquiryConnection>[1] | undefined;
  jest.mocked(openInquiryConnection).mockImplementation((_, callbacks) => {
    socket = callbacks;
    return () => {};
  });
  const outgoing: Message = {
    ...opening,
    senderSide: 'CUSTOMER',
    senderId: account,
  };
  let fetches = 0;
  jest.mocked(authorized).mockImplementation(async (schema, config) => {
    if (config.url === route) return schema.parse(row);
    if (config.url === route + '/messages') return schema.parse(page([], null));
    if (config.url === route + '/timeline') {
      fetches++;
      return schema.parse({
        ...page([], 'checkpoint'),
        items: [{ ...timelineEntry(outgoing), receipt: 'SENT' }],
      });
    }
    throw new Error('Unexpected fixture request');
  });
  try {
    await renderUI(thread());
    expect(await screen.findByLabelText('Sent')).toBeOnTheScreen();
    await waitFor(() => expect(socket).toBeDefined());
    const before = fetches;
    const position = {
      inquiryId: row.id,
      messageId: live.id,
      createdAt: live.createdAt,
    };
    await act(async () => {
      socket?.receiptChanged?.({ ...position, status: 'DELIVERED' });
      socket?.message({ ...outgoing, id: live.id, body: live.body });
    });
    await waitFor(() =>
      expect(screen.getAllByLabelText('Delivered')).toHaveLength(2),
    );
    await act(async () => {
      socket?.receiptChanged?.({
        ...position,
        status: 'SEEN',
        messageId: outgoing.id,
      });
      socket?.receiptChanged?.({
        ...position,
        status: 'SEEN',
        inquiryId: id('5'),
      });
      socket?.receiptChanged?.({
        ...position,
        status: 'DELIVERED',
        messageId: missed.id,
      });
    });
    expect(await screen.findByLabelText('Seen')).toBeOnTheScreen();
    expect(screen.getByLabelText('Delivered')).toBeOnTheScreen();
    expect(fetches).toBe(before);
  } finally {
    queryClient.clear();
  }
});

function InboxSubscription() {
  useMessageUpdates();
  return null;
}

test('the inbox and open room share one delivery acknowledgement, including in-flight duplicates', async () => {
  const sockets = new Map<
    string | null,
    Parameters<typeof openInquiryConnection>[1]
  >();
  jest.mocked(openInquiryConnection).mockImplementation((key, callbacks) => {
    sockets.set(key, callbacks);
    return () => sockets.delete(key);
  });
  let deliveries = 0;
  let release: (() => void) | undefined;
  jest.mocked(authorized).mockImplementation(async (schema, config) => {
    if (config.url === '/conversations')
      return schema.parse({
        ...page([], null),
        unreadChats: 0,
        unreadMessages: 0,
      });
    if (config.url === route) return schema.parse(row);
    if (config.url === route + '/timeline') return schema.parse(page([], null));
    if (config.url === route + '/read') {
      if (config.data.status === 'DELIVERED') {
        deliveries++;
        await new Promise<void>(resolve => {
          release = resolve;
        });
      }
      return schema.parse({ recorded: true });
    }
    throw new Error('Unexpected fixture request');
  });
  try {
    await renderUI(
      <>
        <InboxSubscription />
        {thread()}
      </>,
    );
    await waitFor(() => expect(sockets.size).toBe(2));
    await act(async () => {
      sockets.get(null)?.message(live);
      sockets.get(row.id)?.message(live);
      sockets.get(null)?.message(live);
    });
    expect(await screen.findByText(live.body!)).toBeOnTheScreen();
    await waitFor(() => expect(release).toBeDefined());
    await act(async () => release?.());
    await act(async () => sockets.get(null)?.message(live));
    expect(deliveries).toBe(1);
  } finally {
    queryClient.clear();
  }
});
