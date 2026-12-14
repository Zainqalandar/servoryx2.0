import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, screen } from '@testing-library/react-native';
import type { AppStack } from '../src/app/navigation/types';
import {
  AdminReportDetail,
  ReportFormScreen,
} from '../src/features/admin/ReportScreens';
import { AdminVerificationDetail } from '../src/features/admin/AdminQueues';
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
  await press('Preview image');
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
  expect(screen.queryByText('Reported message fixture')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Retry preview' })).toBeNull();
});

test('verification loads the selected revision and preserves the note when the decision becomes stale', async () => {
  const path = '/admin/verification-submissions/' + id;
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    if (request.url?.endsWith('/decision')) {
      expect(request.data).toEqual({
        expectedStatus: 'PENDING_REVIEW',
        action: 'REQUEST_CORRECTION',
        note: 'Update document.',
      });
      throw new ApiError('CONFLICT', 409);
    }
    expect(request.url).toBe(path);
    return schema.parse({
      id,
      companyId: accountId,
      companyName: 'Harbour Plumbing',
      revision: 2,
      status: 'PENDING_REVIEW',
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
  expect(screen.queryByText('Correction required')).toBeNull();
});
