import React from 'react';
import { Alert, Linking } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, screen } from '@testing-library/react-native';
import type { AppStack } from '../src/app/navigation/types';
import {
  AdminReportDetail,
  ReportFormScreen,
} from '../src/features/admin/ReportScreens';
import { AdminVerificationDetail } from '../src/features/admin/AdminQueues';
import {
  AdminRecordDetail,
  AdminRecords,
} from '../src/features/admin/RecordScreens';
import { ApiError } from '../src/services/http';
import { authorized, useSession } from '../src/services/session';
import { queryClient } from '../src/services/queryClient';
import { renderUI } from './support/render';

jest.mock('../src/services/session', () => ({
  ...jest.requireActual('../src/services/session'),
  authorized: jest.fn(),
  restoreSession: jest.fn().mockResolvedValue(undefined),
}));

const id = 'a'.repeat(24);
const accountId = 'b'.repeat(24);
const messageId = 'c'.repeat(24);
const date = '2026-12-14T06:00:00.000Z';
const base = {
  id,
  targetId: messageId,
  targetType: 'MESSAGE',
  status: 'OPEN',
  reason: 'Reported fixture reason.',
  createdAt: date,
  decidedAt: null,
  resultingTargetState: null,
};
const Stack = createNativeStackNavigator<AppStack>();
function nav(children: React.ReactNode) {
  return renderUI(
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{ headerShown: false, animation: 'none' }}
      >
        {children}
      </Stack.Navigator>
    </NavigationContainer>,
  );
}
async function press(name: string) {
  const control = await screen.findByRole('button', { name });
  await act(async () => fireEvent.press(control));
}
beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  useSession.setState({
    session: { state: 'active', role: 'ADMIN', accountId },
    online: true,
  });
});

const category = {
  id,
  kind: 'CATEGORY',
  name: 'Bolling',
  state: 'ACTIVE',
  createdAt: date,
  companyId: null,
  businessId: null,
  ownerId: null,
  email: null,
  role: null,
  businessType: 'PLUMBING',
  verificationStatus: null,
  published: null,
  city: null,
  countryCode: null,
  categoryId: null,
};

test('platform record search uses the selected kind and its filtered total', async () => {
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    const categories = request.url === '/admin/records/CATEGORY';
    expect(request.url).toBe(
      categories ? '/admin/records/CATEGORY' : '/admin/records/ACCOUNT',
    );
    const search = request.params.q as string | undefined;
    const item = categories
      ? category
      : {
          ...category,
          kind: 'ACCOUNT',
          name: 'Fixture account',
          businessType: null,
        };
    const matched = categories ? 0 : 1;
    const total = search ? matched : categories ? 16 : 75;
    return schema.parse({
      total,
      items: total ? [item] : [],
      page: {
        nextCursor: total > 1 ? 'next-page' : null,
        limit: 1,
        hasMore: total > 1,
      },
    });
  });
  await nav(<Stack.Screen name="AdminRecords" component={AdminRecords} />);
  expect(await screen.findByText('75 total records')).toBeTruthy();
  fireEvent.changeText(
    screen.getByLabelText('Search accounts'),
    'owner@example.test',
  );
  expect(await screen.findByText('1 total record')).toBeTruthy();
  expect(jest.mocked(authorized).mock.lastCall?.[1]).toMatchObject({
    url: '/admin/records/ACCOUNT',
    params: { q: 'owner@example.test' },
  });

  const categories = screen.getByRole('radio', { name: 'Categories' });
  await act(async () => fireEvent.press(categories));
  expect(await screen.findByText('16 total records')).toBeTruthy();
  expect(screen.queryByText('75 total records')).toBeNull();
  fireEvent.changeText(
    screen.getByLabelText('Search service categories'),
    'lighting',
  );
  expect(await screen.findByText('0 total records')).toBeTruthy();
  expect(screen.getByText('No matching records')).toBeTruthy();
  expect(jest.mocked(authorized).mock.lastCall?.[1]).toMatchObject({
    url: '/admin/records/CATEGORY',
    params: { q: 'lighting' },
  });
  await press('Clear record search');
  expect(await screen.findByText('16 total records')).toBeTruthy();
});

test('category deletion confirms first, explains assigned services and refreshes the list on retry', async () => {
  let attempts = 0;
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    if (request.method === 'DELETE') {
      expect(request.url).toBe('/admin/service-categories/' + id);
      if (++attempts === 1) {
        throw new ApiError('CONFLICT', 409, [
          { path: 'categoryId', code: 'category_in_use' },
        ]);
      }
      return schema.parse(undefined);
    }
    if (request.url === '/admin/records/CATEGORY')
      return schema.parse({
        total: attempts < 2 ? 1 : 0,
        items: attempts < 2 ? [category] : [],
        page: { nextCursor: null, limit: 20, hasMore: false },
      });
    return schema.parse({
      ...category,
      details: {
        description: null,
        address: null,
        contactPhone: null,
        contactEmail: null,
        employeeCount: null,
        timezone: null,
        currency: null,
        serviceAreas: [],
        price: null,
        location: null,
        hours: [],
      },
      audit: [],
    });
  });
  try {
    await nav(
      <>
        <Stack.Screen
          name="AdminRecords"
          component={AdminRecords}
          initialParams={{ kind: 'CATEGORY' }}
        />
        <Stack.Screen name="AdminRecordDetail" component={AdminRecordDetail} />
      </>,
    );
    expect(await screen.findByText('1 total record')).toBeTruthy();
    await press('Inspect service category: Bolling');
    await press('Delete category');
    expect(alert.mock.lastCall?.[1]).toContain('Bolling');
    expect(attempts).toBe(0);
    await act(async () => alert.mock.lastCall?.[2]?.[1].onPress?.());
    expect(await screen.findByText(/Services use this category/)).toBeTruthy();
    await press('Delete category');
    await act(async () => alert.mock.lastCall?.[2]?.[1].onPress?.());
    expect(await screen.findByText('Service categories')).toBeTruthy();
    expect(await screen.findByText('0 total records')).toBeTruthy();
    expect(screen.queryByText('Bolling')).toBeNull();
    expect(attempts).toBe(2);
  } finally {
    alert.mockRestore();
  }
});

test('report reason is validated, retained on failure and retried with one request key', async () => {
  useSession.setState({
    session: { state: 'active', role: 'CUSTOMER', accountId },
  });
  const sent: Record<string, unknown>[] = [];
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    expect(request.url).toBe('/reports');
    sent.push(request.data);
    if (sent.length === 1) throw new ApiError('NETWORK');
    return schema.parse(base);
  });
  await nav(
    <Stack.Screen
      name="SubmitReport"
      component={ReportFormScreen}
      initialParams={{
        targetType: 'MESSAGE',
        targetId: messageId,
        title: 'Report this message',
      }}
    />,
  );
  await press('Submit report');
  expect(await screen.findByText(/Enter a reason for reporting/)).toBeTruthy();
  expect(sent).toHaveLength(0);
  fireEvent.changeText(
    screen.getByLabelText('Reason'),
    '  Reported fixture reason.  ',
  );
  await press('Submit report');
  expect(await screen.findByText(/Your input is still here/)).toBeTruthy();
  expect(screen.getByDisplayValue('  Reported fixture reason.  ')).toBeTruthy();
  expect(screen.queryByText('Report received')).toBeNull();
  await press('Submit report');
  expect(await screen.findByText('Report received')).toBeTruthy();
  expect(sent[0]).toEqual(sent[1]);
  expect(sent[1]?.reason).toBe('Reported fixture reason.');
});

test('review state gates private evidence, its ticket is report-scoped, and a saved decision removes the evidence', async () => {
  const secured = {
    assetId: 'fixture-asset',
    resourceType: 'image',
    visibility: 'RESTRICTED',
  };
  let status = 'OPEN';
  const seen: string[] = [];
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    seen.push(request.url ?? '');
    if (request.url?.includes('/evidence/'))
      throw new ApiError('NOT_FOUND', 404);
    if (request.method === 'POST') {
      expect(request.data.note).toBe('Decision fixture note');
      status = request.data.action === 'START' ? 'UNDER_REVIEW' : 'RESOLVED';
    }
    return schema.parse({
      ...base,
      status,
      reporterId: accountId,
      reporterName: 'Fixture',
      reporterRole: 'CUSTOMER',
      decision: status === 'RESOLVED' ? 'Decision fixture note' : null,
      target: null,
      audit: [],
      evidence:
        status === 'UNDER_REVIEW'
          ? {
              id: messageId,
              body: 'Reported message fixture',
              kind: 'IMAGE',
              quotation: null,
              attachments: [secured],
              createdAt: date,
            }
          : null,
    });
  });
  await nav(
    <Stack.Screen
      name="AdminReportDetail"
      component={AdminReportDetail}
      initialParams={{ id }}
    />,
  );
  expect(
    await screen.findByText('Start the review to open the reported message.'),
  ).toBeTruthy();
  expect(screen.queryByText('Reported message fixture')).toBeNull();
  await press('Start review');
  fireEvent.changeText(
    screen.getByLabelText('Decision note'),
    'Decision fixture note',
  );
  await press('Start review');
  expect(await screen.findByText('Reported message fixture')).toBeTruthy();
  await press('Preview reported attachment');
  expect(await screen.findByText(/Could not open this file/)).toBeTruthy();
  expect(seen).toContain(
    '/admin/reports/' + id + '/evidence/fixture-asset/access',
  );
  await press('Resolve report');
  fireEvent.changeText(
    screen.getByLabelText('Decision note'),
    'Decision fixture note',
  );
  await press('Resolve report');
  expect(await screen.findByText('Saved decision')).toBeTruthy();
  expect(await screen.findByText('Decision history')).toBeTruthy();
  expect(screen.queryByText('Reported message fixture')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Retry preview' })).toBeNull();
});

test('verification loads the selected revision and preserves the note when the decision becomes stale', async () => {
  const path = '/admin/verification-submissions/' + id;
  let changed = false;
  let writes = 0;
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    if (request.url?.endsWith('/decision')) {
      writes += 1;
      expect(request.data).toEqual({
        expectedStatus: 'PENDING_REVIEW',
        action: 'REQUEST_CORRECTION',
        note: 'Update document.',
      });
      changed = true;
      throw new ApiError('CONFLICT', 409);
    }
    expect(request.url).toBe(path);
    return schema.parse({
      id,
      companyId: accountId,
      companyName: 'Harbour Plumbing',
      revision: 2,
      status: changed ? 'APPROVED' : 'PENDING_REVIEW',
      submittedAt: date,
      documentCount: 0,
      documents: [],
      previousSubmissionId: null,
      profile: null,
      reviewedAt: null,
      decisionNote: null,
    });
  });
  await nav(
    <Stack.Screen
      name="AdminVerificationDetail"
      component={AdminVerificationDetail}
      initialParams={{ id }}
    />,
  );
  expect(await screen.findByText('Harbour Plumbing')).toBeTruthy();
  await press('Request correction');
  fireEvent.changeText(
    screen.getByLabelText('Decision note'),
    'Update document.',
  );
  await press('Request correction');
  expect(
    await screen.findByRole('button', { name: 'Reload record' }),
  ).toBeTruthy();
  expect(screen.getByDisplayValue('Update document.')).toBeTruthy();
  expect(screen.getByText('Decision changed')).toBeTruthy();
  expect(
    screen.queryByRole('button', { name: 'Request correction' }),
  ).toBeNull();
  expect(screen.queryByText('Correction required')).toBeNull();
  await press('Reload record');
  expect(await screen.findByLabelText('Approved')).toBeTruthy();
  expect(
    screen.queryByRole('button', { name: 'Request correction' }),
  ).toBeNull();
  expect(writes).toBe(1);
});

test('the protected viewer obtains a fresh revision-bound PDF ticket only when its open button is pressed', async () => {
  const evidence = {
    assetId: 'revision-pdf',
    resourceType: 'raw',
    visibility: 'RESTRICTED',
  };
  const url = 'https://api.cloudinary.com/v1_1/example/raw/download?fixture';
  const calls = jest.mocked(authorized);
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  calls.mockImplementation(async (schema, request) => {
    if (request.url?.endsWith('/access')) {
      return schema.parse({
        url,
        mimeType: 'application/pdf',
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      });
    }
    return schema.parse({
      id,
      companyId: accountId,
      companyName: 'Harbour Plumbing',
      revision: 2,
      status: 'PENDING_REVIEW',
      submittedAt: date,
      documentCount: 1,
      documents: [evidence],
      previousSubmissionId: null,
      profile: null,
      reviewedAt: null,
      decisionNote: null,
    });
  });
  await nav(
    <Stack.Screen
      name="AdminVerificationDetail"
      component={AdminVerificationDetail}
      initialParams={{ id }}
    />,
  );
  await press('Preview restricted document 1');
  expect(
    await screen.findByText('Revision 2 · Restricted evidence'),
  ).toBeTruthy();
  expect(
    calls.mock.calls.some(([, request]) => request.url?.endsWith('/access')),
  ).toBe(false);
  await press('Open secured document');
  expect(
    calls.mock.calls.some(
      ([, request]) =>
        request.method === 'POST' &&
        request.url ===
          `/admin/verification-submissions/${id}/evidence/revision-pdf/access`,
    ),
  ).toBe(true);
  expect(open).toHaveBeenCalledWith(url);
  open.mockRestore();
});

const details = {
  description: null,
  address: null,
  contactPhone: null,
  contactEmail: null,
  employeeCount: null,
  timezone: null,
  currency: null,
  serviceAreas: [],
  price: null,
  location: null,
  hours: [],
};

test('company branches use Admin counts and keep disabled branches in the trade filter', async () => {
  const electrical = 'd'.repeat(24);
  const plumbing = 'e'.repeat(24);
  const branchId = 'f'.repeat(24);
  const calls = jest.mocked(authorized);
  calls.mockImplementation(async (schema, request) => {
    if (request.url === '/admin/records/BRANCH') {
      const electricalScope = request.params.parentId === electrical;
      return schema.parse({
        total: electricalScope ? 21 : 1,
        page: {
          limit: 20,
          hasMore: electricalScope,
          nextCursor: electricalScope ? 'next-page' : null,
        },
        items: [
          {
            ...category,
            kind: 'BRANCH',
            companyId: id,
            businessId: request.params.parentId,
            id: electricalScope ? messageId : branchId,
            name: electricalScope ? 'Power branch' : 'Water branch',
            state: electricalScope ? 'ACTIVE' : 'DISABLED',
          },
        ],
      });
    }
    if (request.url === '/admin/records/BRANCH/' + branchId)
      return schema.parse({
        ...category,
        kind: 'BRANCH',
        id: branchId,
        name: 'Water branch',
        state: 'DISABLED',
        details: {
          ...details,
          serviceAreas: ['Central'],
          hours: [
            {
              weekday: 2,
              intervals: [{ open: '23:00', close: '03:00', overnight: true }],
            },
          ],
        },
        audit: [],
      });
    return schema.parse({
      ...category,
      kind: 'COMPANY',
      name: 'Trade fixture',
      verificationStatus: 'VERIFIED',
      details: {
        ...details,
        businesses: [
          { id: electrical, type: 'ELECTRICAL', name: 'Power', active: true },
          { id: plumbing, type: 'PLUMBING', name: 'Water', active: false },
        ],
      },
      audit: [],
    });
  });
  await nav(
    <Stack.Screen
      name="AdminRecordDetail"
      component={AdminRecordDetail}
      initialParams={{ kind: 'COMPANY', id }}
    />,
  );
  expect(await screen.findByText('Branches (22)')).toBeTruthy();
  expect(screen.getByText('Water branch')).toBeTruthy();
  await act(async () =>
    fireEvent.press(screen.getByRole('radio', { name: 'Plumbing 1' })),
  );
  expect(screen.queryByText('Power branch')).toBeNull();
  expect(screen.getByText('Plumbing · Disabled')).toBeTruthy();
  await press('View branch');
  expect(await screen.findByText('23:00 – 03:00 next day')).toBeTruthy();
  expect(screen.getByText('Central')).toBeTruthy();
  expect(
    calls.mock.calls.every(([, config]) =>
      config.url?.startsWith('/admin/records/'),
    ),
  ).toBe(true);
});

test('a product decision requires a note and preserves it through a conflict without auto-submitting', async () => {
  const calls = jest.mocked(authorized);
  const writes: unknown[] = [];
  calls.mockImplementation(async (schema, request) => {
    if (request.method === 'POST') {
      writes.push(request.data);
      if (writes.length === 1) throw new ApiError('CONFLICT', 409);
    }
    return schema.parse({
      ...category,
      kind: 'PRODUCT',
      name: 'Fixture product',
      published: false,
      state:
        writes.length === 0
          ? 'ACTIVE'
          : writes.length === 1
          ? 'HIDDEN'
          : 'REMOVED',
      details: {
        ...details,
        price: { currencyCode: 'PKR', amount: '1050.00' },
      },
      audit: [],
    });
  });
  await nav(
    <Stack.Screen
      name="AdminRecordDetail"
      component={AdminRecordDetail}
      initialParams={{ kind: 'PRODUCT', id }}
    />,
  );
  expect(await screen.findByText('Unpublished')).toBeTruthy();
  expect(screen.getByText('PKR 1,050.00')).toBeTruthy();
  await press('Manage status');
  await press('Hide product');
  await press('Hide product');
  expect(await screen.findByText(/Enter a decision note/)).toBeTruthy();
  expect(writes).toHaveLength(0);
  fireEvent.changeText(screen.getByLabelText('Decision note'), 'Fixture note');
  await press('Hide product');
  expect(await screen.findByText('Decision changed')).toBeTruthy();
  await press('Reload record');
  await press('Remove product');
  expect(screen.getByDisplayValue('Fixture note')).toBeTruthy();
  expect(writes).toHaveLength(1);
  await press('Remove product');
  expect(await screen.findByLabelText('Removed')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Manage status' })).toBeNull();
  expect(writes).toEqual([
    { state: 'HIDDEN', expectedState: 'ACTIVE', note: 'Fixture note' },
    { state: 'REMOVED', expectedState: 'HIDDEN', note: 'Fixture note' },
  ]);
});

test('Admin accounts can be inspected but cannot be blocked', async () => {
  jest
    .mocked(authorized)
    .mockImplementation(async schema =>
      schema.parse({
        ...category,
        kind: 'ACCOUNT',
        name: 'Admin fixture',
        role: 'ADMIN',
        details,
        audit: [],
      }),
    );
  await nav(
    <Stack.Screen
      name="AdminRecordDetail"
      component={AdminRecordDetail}
      initialParams={{ kind: 'ACCOUNT', id }}
    />,
  );
  expect(await screen.findByText('Admin account')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Manage status' })).toBeNull();
  expect(screen.getByRole('button', { name: 'History' })).toBeTruthy();
});
