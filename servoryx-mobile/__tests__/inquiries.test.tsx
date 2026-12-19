import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import type { AxiosRequestConfig } from 'axios';
import { renderUI } from './support/render';
import { NewInquiryScreen } from '../src/features/inquiries/NewInquiryScreen';
import { ExploreConversation } from '../src/features/inquiries/ExploreConversation';
import {
  CustomerInbox,
  ManagerInbox,
  OwnerInbox,
} from '../src/features/inquiries/InboxNavigator';
import { ManagerAccessProvider } from '../src/features/manager/ManagerAccessProvider';
import type { ExploreStack } from '../src/features/discovery/navigation';
import type {
  Inquiry,
  InquirySelection,
  Message,
} from '../src/features/inquiries/inquiryApi';
import { ApiError } from '../src/services/http';
import { queryClient } from '../src/services/queryClient';
import { authorized, useSession } from '../src/services/session';

jest.mock('../src/services/session', () => ({
  ...jest.requireActual('../src/services/session'),
  authorized: jest.fn(),
  restoreSession: jest.fn().mockResolvedValue(undefined),
}));

const Stack = createNativeStackNavigator<ExploreStack>();
const transport = jest.mocked(authorized);
const id = (value: string) => value.repeat(24);
const utc = '2026-12-14T04:00:00.000Z';
const customerId = id('a');
const ownerId = id('b');
const managerId = id('c');
const selection: InquirySelection = {
  companyId: id('1'),
  businessId: id('2'),
  branchId: id('3'),
  serviceId: id('4'),
  branchServiceId: id('5'),
  offering: {
    companyName: 'Harbour Plumbing',
    branchName: 'Clifton branch',
    businessName: 'Pipe Services',
    serviceName: 'Kitchen leak inspection',
    price: { amount: '1500.00', currencyCode: 'PKR' },
  },
};
const inquiry: Inquiry = {
  ...selection,
  id: id('6'),
  customerId,
  createdAt: utc,
};
const opening: Message = {
  id: id('7'),
  inquiryId: inquiry.id,
  senderId: customerId,
  senderSide: 'CUSTOMER',
  kind: 'TEXT',
  body: 'Please inspect the leak.',
  quotation: null,
  attachments: [],
  createdAt: utc,
};
const thread = '/inquiries/' + inquiry.id;
const page = (items: unknown[], nextCursor: string | null = null) => ({
  items,
  page: { limit: 20, hasMore: !!nextCursor, nextCursor },
});
function entry(message: Message = opening, topic: Inquiry = inquiry) {
  return {
    inquiry: topic,
    message,
    first: message.id === opening.id,
    unread: 0,
    staff: null,
    available: true,
    image: null,
    identity: {
      ...topic.offering,
      city: 'Karachi',
      businessType: 'PLUMBING',
      verified: true,
      logo: null,
      customerName: 'Ahmed Ali',
    },
  };
}
const inbox = (items: Inquiry[]) => ({
  ...page(items.map(i => entry(opening, i))),
  unreadChats: 0,
  unreadMessages: 0,
});
const newChat = () =>
  renderUI(
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="NewInquiry"
        screenOptions={{ headerShown: false, animation: 'none' }}
      >
        <Stack.Screen
          name="NewInquiry"
          component={NewInquiryScreen}
          initialParams={selection}
        />
        <Stack.Screen
          name="InquiryConversation"
          component={ExploreConversation}
        />
      </Stack.Navigator>
    </NavigationContainer>,
  );
const authorizedMock = (respond: (request: AxiosRequestConfig) => unknown) =>
  transport.mockImplementation(async (schema, request) =>
    schema.parse(
      request.url === '/conversations/branches'
        ? page([])
        : request.url?.endsWith('/read')
        ? { recorded: true }
        : await respond(request),
    ),
  );
async function press(name: string) {
  const button = await screen.findByRole('button', { name }, { timeout: 4000 });
  await act(async () => fireEvent.press(button));
}

beforeEach(() => {
  queryClient.clear();
  transport.mockReset();
  useSession.setState({
    session: { state: 'active', role: 'CUSTOMER', accountId: customerId },
    online: true,
  });
});
afterEach(() => queryClient.clear());

test('keeps the initial draft and key after a lost response, then opens the one accepted conversation', async () => {
  const writes: unknown[] = [];
  authorizedMock(req => {
    if (req.url === '/conversations') return inbox([]);
    if (req.url === '/inquiries' && req.method === 'POST') {
      writes.push(req.data);
      if (writes.length === 1) throw new ApiError('NETWORK');
      return { inquiry, firstMessage: opening };
    }
    if (req.url === thread) return inquiry;
    if (req.url === thread + '/timeline') return page([entry(), entry()]);
    throw new Error('Unexpected API request');
  });
  await newChat();
  await screen.findByLabelText('Your message');
  await press('Send message');
  expect(screen.getByText(/Enter a message to start/)).toBeOnTheScreen();
  expect(writes).toHaveLength(0);
  await act(async () =>
    fireEvent.changeText(
      screen.getByLabelText('Your message'),
      '  ' + opening.body + '  ',
    ),
  );
  await press('Send message');
  expect(
    await screen.findByText(/Send could not be confirmed/),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText('Your message')).toHaveDisplayValue(
    '  ' + opening.body + '  ',
  );
  expect(screen.queryByText('Conversation')).toBeNull();
  await press('Retry send');
  expect(await screen.findByText(opening.body!)).toBeOnTheScreen();
  expect(screen.getAllByText(opening.body!)).toHaveLength(1);
  expect(writes).toHaveLength(2);
  expect(writes[0]).toEqual(writes[1]);
  expect(writes[0]).toEqual({
    branchServiceId: selection.branchServiceId,
    body: opening.body,
    requestKey: expect.any(String),
  });
  expect(screen.queryByRole('button', { name: 'New quotation' })).toBeNull();
});

test('keeps required text while a private photo upload fails and retries with the same upload key', async () => {
  const uploads: string[] = [];
  let payload: unknown;
  jest.mocked(launchImageLibrary).mockResolvedValueOnce({
    assets: [
      {
        uri: 'file:///fixture.png',
        type: 'image/png',
        fileName: 'fixture.png',
        fileSize: 400,
      },
    ],
  });
  const ref = {
    assetId: 'fixture_asset',
    resourceType: 'image',
    visibility: 'RESTRICTED',
  } as const;
  authorizedMock(req => {
    if (req.url === '/media') {
      const data = req.data as FormData;
      uploads.push(String(data.getAll('requestKey')[0]));
      expect(data.getAll('branchServiceId')).toEqual([
        selection.branchServiceId,
      ]);
      if (uploads.length === 1) throw new ApiError('MEDIA_UNAVAILABLE', 503);
      return {
        ref,
        purpose: 'CHAT_IMAGE',
        mimeType: 'image/webp',
        bytes: 400,
        status: 'UPLOADED',
      };
    }
    if (req.url === '/conversations') return inbox([]);
    if (req.url === '/inquiries') {
      payload = req.data;
      return {
        inquiry,
        firstMessage: { ...opening, kind: 'IMAGE', attachments: [ref] },
      };
    }
    if (req.url === thread) return inquiry;
    if (req.url === thread + '/timeline')
      return page([entry({ ...opening, kind: 'IMAGE', attachments: [ref] })]);
    if (req.url === '/media/fixture_asset/access')
      throw new ApiError('NOT_FOUND', 404);
    throw new Error('Unexpected API request');
  });
  await newChat();
  await screen.findByLabelText('Your message');
  await act(async () =>
    fireEvent.changeText(screen.getByLabelText('Your message'), opening.body!),
  );
  await press('Add photo');
  await press('Choose photo');
  await press('Upload file');
  expect(await screen.findByText('Upload failed')).toBeOnTheScreen();
  expect(screen.getByLabelText('Your message')).toHaveDisplayValue(
    opening.body!,
  );
  expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
  expect(payload).toBeUndefined();
  await press('Retry upload');
  expect(await screen.findByText('Ready · Private')).toBeOnTheScreen();
  expect(uploads).toHaveLength(2);
  expect(uploads[0]).toBe(uploads[1]);
  await press('Send message');
  expect(
    await screen.findByText(selection.offering.companyName),
  ).toBeOnTheScreen();
  expect(payload).toEqual(
    expect.objectContaining({
      attachmentAssetIds: [ref.assetId],
      body: opening.body,
    }),
  );
  await press('View photo');
  expect(await screen.findByText('Photo couldn’t load')).toBeOnTheScreen();
  expect(screen.getByText('Private chat photo')).toBeOnTheScreen();
  expect(
    screen.queryByLabelText('Photo attached to the conversation'),
  ).toBeNull();
  await press('Retry viewing photo');
  expect(await screen.findByText('Photo couldn’t load')).toBeOnTheScreen();
  expect(
    transport.mock.calls.filter(
      ([, request]) => request.url === '/media/fixture_asset/access',
    ),
  ).toHaveLength(2);
});

test('searches conversations on the server and keeps an unconfirmed reply as a draft until the same send succeeds', async () => {
  let rejectSend: (error: unknown) => void = () => undefined;
  const requests: unknown[] = [];
  const reply = {
    ...opening,
    id: id('9'),
    body: 'The left fitting is leaking.',
  };
  const another = {
    ...inquiry,
    id: id('8'),
    offering: { ...inquiry.offering, serviceName: 'Socket inspection' },
  };
  authorizedMock(req => {
    if (req.url === '/conversations')
      return inbox(
        req.params.q === 'Clifton kitchen'
          ? []
          : req.params.q === 'kitchen'
          ? [inquiry]
          : [inquiry, another],
      );
    if (req.url === thread) return inquiry;
    if (req.url === thread + '/messages' && req.method === 'POST') {
      requests.push(req.data);
      if (requests.length === 1)
        return new Promise((_, reject) => {
          rejectSend = reject;
        });
      return reply;
    }
    if (req.url === thread + '/timeline') return page([entry()]);
    throw new Error('Unexpected API request');
  });
  await renderUI(
    <NavigationContainer>
      <CustomerInbox />
    </NavigationContainer>,
  );
  expect(await screen.findByText('Messages')).toBeOnTheScreen();
  await act(async () =>
    fireEvent.changeText(
      screen.getByLabelText('Search conversations'),
      'Clifton kitchen',
    ),
  );
  expect(
    await screen.findByText(/No matching conversations/),
  ).toBeOnTheScreen();
  await act(async () =>
    fireEvent.changeText(
      screen.getByLabelText('Search conversations'),
      'kitchen',
    ),
  );
  expect(screen.queryByText('Socket inspection')).toBeNull();
  await press('Open chat with Harbour Plumbing, Clifton branch');
  expect(await screen.findByText(opening.body!)).toBeOnTheScreen();
  await act(async () =>
    fireEvent.changeText(screen.getByLabelText('Message'), reply.body!),
  );
  await press('Send message');
  expect(
    await screen.findByText('Waiting for server confirmation.'),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText('Your draft')).toHaveDisplayValue(reply.body!);
  expect(screen.queryByText(reply.body!)).toBeNull();
  await act(async () => rejectSend(new ApiError('NETWORK')));
  expect(await screen.findByText('Send not confirmed')).toBeOnTheScreen();
  expect(screen.getByLabelText('Your draft')).toHaveDisplayValue(reply.body!);
  await press('Retry send');
  expect(await screen.findByText(reply.body!)).toBeOnTheScreen();
  expect(screen.queryByText('Send not confirmed')).toBeNull();
  expect(requests).toHaveLength(2);
  expect(requests[0]).toEqual(requests[1]);
});

test('Owner inbox loads older pages and sends an explicit decimal quotation', async () => {
  useSession.setState({
    session: { state: 'active', role: 'OWNER', accountId: ownerId },
  });
  const older = {
    ...opening,
    id: id('8'),
    body: 'Earlier message',
    createdAt: '2026-12-13T04:00:00.000Z',
  };
  let quote: Message | undefined;
  let submitted: unknown;
  authorizedMock(req => {
    if (req.url === '/conversations') return inbox([inquiry]);
    if (req.url === thread) return inquiry;
    if (req.url === thread + '/messages' || req.url === thread + '/timeline') {
      if (req.method === 'POST') {
        submitted = req.data;
        quote = {
          ...opening,
          id: id('9'),
          senderSide: 'COMPANY',
          senderId: ownerId,
          body: null,
          kind: 'QUOTATION',
          quotation: { ...req.data.quotation, validityNote: null },
        };
        return quote;
      }
      return req.params.cursor
        ? page([entry(), entry(older)])
        : page(quote ? [entry(quote), entry()] : [entry()], 'older');
    }
    throw new Error('Unexpected API request');
  });
  await renderUI(
    <NavigationContainer>
      <OwnerInbox />
    </NavigationContainer>,
  );
  await press('Open chat with Ahmed Ali, Clifton branch');
  expect(await screen.findByText(opening.body!)).toBeOnTheScreen();
  await press('Load older messages');
  expect(await screen.findByText(older.body!)).toBeOnTheScreen();
  expect(screen.getAllByText(opening.body!)).toHaveLength(1);
  await press('Message options');
  await press('New quotation');
  expect(screen.getByText('Listed price')).toBeOnTheScreen();
  expect(screen.getAllByText('PKR 1,500.00').length).toBeGreaterThan(0);
  await act(async () =>
    fireEvent.changeText(screen.getByLabelText('Estimate amount'), '2500,5'),
  );
  await act(async () =>
    fireEvent.changeText(
      screen.getByLabelText('What does the estimate cover?'),
      'Inspect valve and supply line.',
    ),
  );
  await press('Send quotation');
  expect(
    await screen.findByText('Inspect valve and supply line.'),
  ).toBeOnTheScreen();
  expect(screen.getByText('PKR 2,500.50')).toBeOnTheScreen();
  expect(submitted).toEqual(
    expect.objectContaining({
      kind: 'QUOTATION',
      quotation: {
        price: { amount: '2500.50', currencyCode: 'PKR' },
        estimateText: 'Inspect valve and supply line.',
      },
    }),
  );
});

test('Manager inbox applies selected business, hides a wrong branch, and drops inaccessible conversation routes', async () => {
  useSession.setState({
    session: { state: 'active', role: 'MANAGER', accountId: managerId },
  });
  const memberId = id('d');
  let revoked = false;
  const neighbor = {
    ...inquiry,
    id: id('e'),
    branchId: id('f'),
    offering: { ...inquiry.offering, serviceName: 'Wrong branch service' },
  };
  authorizedMock(req => {
    if (req.url === '/manager/memberships')
      return page([
        {
          id: memberId,
          companyId: selection.companyId,
          companyName: selection.offering.companyName,
          accountId: managerId,
          status: 'ACTIVE',
          createdAt: utc,
        },
      ]);
    if (req.url === '/manager/memberships/' + memberId + '/grants')
      return page(
        revoked
          ? []
          : [
              {
                id: id('0'),
                scope: 'BRANCH',
                targetId: selection.branchId,
                actions: ['INQUIRY_READ'],
                active: true,
                businessId: selection.businessId,
                businessType: 'PLUMBING',
                businessName: 'Pipe Services',
                targetName: 'Clifton branch',
                targetAvailable: false,
              },
            ],
      );
    if (req.url === '/conversations') {
      expect(req.params.businessId).toBe(selection.businessId);
      return inbox([inquiry, neighbor]);
    }
    if (req.url === thread) {
      if (revoked) throw new ApiError('NOT_FOUND', 404);
      return inquiry;
    }
    if (req.url === thread + '/timeline') return page([entry()]);
    throw new Error('Unexpected API request');
  });
  await renderUI(
    <NavigationContainer>
      <ManagerAccessProvider>
        <ManagerInbox />
      </ManagerAccessProvider>
    </NavigationContainer>,
  );
  await press('Open chat with Ahmed Ali, Clifton branch');
  expect(await screen.findByText(opening.body!)).toBeOnTheScreen();
  expect(screen.queryByText('Wrong branch service')).toBeNull();
  expect(screen.getByText(/access allows you to read/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Send message' })).toBeNull();
  revoked = true;
  await press('Chat details');
  await press('Refresh messages');
  expect(await screen.findByText('Access changed')).toBeOnTheScreen();
  expect(screen.queryByText(opening.body!)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Go back' })).toBeNull();
  await waitFor(() =>
    expect(
      queryClient.getQueriesData({ queryKey: ['inquiries', managerId] }),
    ).toHaveLength(0),
  );
});

test('returns to the existing service conversation without creating an empty inquiry', async () => {
  const writes: unknown[] = [];
  authorizedMock(req => {
    if (req.method === 'POST') writes.push(req.data);
    if (req.url === '/conversations') return inbox([inquiry]);
    if (req.url === thread) return inquiry;
    if (req.url === thread + '/timeline') return page([entry()]);
    throw new Error('Unexpected request');
  });
  await newChat();
  expect(await screen.findByText(opening.body!)).toBeOnTheScreen();
  expect(screen.queryByText('Asking about')).toBeNull();
  expect(writes).toHaveLength(0);
});
test('another service in the same branch keeps the timeline and submits the new offering once', async () => {
  const old = {
    ...inquiry,
    branchServiceId: id('a'),
    serviceId: id('b'),
    offering: { ...inquiry.offering, serviceName: 'Drain cleaning' },
  };
  const writes: unknown[] = [];
  authorizedMock(req => {
    if (req.url === '/conversations')
      return inbox(req.params.branchServiceId ? [] : [old]);
    if (req.url === thread) return old;
    if (req.url === thread + '/timeline') return page([entry(opening, old)]);
    if (req.url === '/inquiries') {
      writes.push(req.data);
      return { inquiry: { ...inquiry, id: id('2') }, firstMessage: opening };
    }
    throw new Error('Unexpected request');
  });
  await newChat();
  expect(await screen.findByText(opening.body!)).toBeOnTheScreen();
  expect(screen.getByText('Asking about')).toBeOnTheScreen();
  expect(screen.getByText('Drain cleaning')).toBeOnTheScreen();
  expect(writes).toHaveLength(0);
  await act(async () =>
    fireEvent.changeText(screen.getByLabelText('Your message'), 'New question'),
  );
  await press('Send message');
  expect(writes).toEqual([
    expect.objectContaining({
      branchServiceId: selection.branchServiceId,
      body: 'New question',
    }),
  ]);
});
test('switching service targets the selected inquiry and a typed draft locks the selector', async () => {
  const alt = {
    ...inquiry,
    id: id('d'),
    branchServiceId: id('e'),
    serviceId: id('f'),
    offering: { ...inquiry.offering, serviceName: 'Tap repair' },
  };
  const other = {
    ...opening,
    id: id('8'),
    inquiryId: alt.id,
    body: 'Question about the tap',
  };
  const messages = [entry(), entry(other, alt)];
  const replies: string[] = [];
  authorizedMock(req => {
    if (req.url === '/conversations') return inbox([inquiry]);
    if (req.url === thread) return inquiry;
    if (req.url === '/inquiries/' + alt.id) return alt;
    if (req.url?.endsWith('/timeline') || req.url?.endsWith('/discussions'))
      return page(messages);
    if (req.method === 'POST' && req.url?.endsWith('/messages')) {
      replies.push(req.url);
      return { ...other, id: id('9'), body: 'Follow up' };
    }
    throw new Error('Unexpected request');
  });
  await renderUI(
    <NavigationContainer>
      <CustomerInbox />
    </NavigationContainer>,
  );
  await press('Open chat with Harbour Plumbing, Clifton branch');
  await screen.findByText(other.body);
  await press('Switch discussion');
  await press('Discuss Tap repair');
  expect(await screen.findByText('Discussing · Tap repair')).toBeOnTheScreen();
  await act(async () =>
    fireEvent.changeText(screen.getByLabelText('Message'), 'Follow up'),
  );
  await press('Switch discussion');
  expect(
    await screen.findByRole('button', {
      name: 'Discuss Kitchen leak inspection',
    }),
  ).toBeDisabled();
  await press('Close');
  await press('Send message');
  await waitFor(() =>
    expect(replies).toEqual(['/inquiries/' + alt.id + '/messages']),
  );
});
