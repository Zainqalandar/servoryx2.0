import { ReportFormScreen } from '../src/features/admin/ReportScreens';
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, screen } from '@testing-library/react-native';
import type { AppStack } from '../src/app/navigation/types';
import {
  CompanyFeedbackScreen,
  PublicReviewsScreen,
} from '../src/features/reviews/FeedbackScreen';
import { InquiryReviewScreen } from '../src/features/reviews/InquiryReviewScreen';
import { ApiError, send } from '../src/services/http';
import { queryClient } from '../src/services/queryClient';
import { authorized, useSession } from '../src/services/session';
import { renderUI } from './support/render';

jest.mock('../src/services/session', () => ({
  ...jest.requireActual('../src/services/session'),
  authorized: jest.fn(),
  restoreSession: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../src/services/http', () => ({
  ...jest.requireActual('../src/services/http'),
  send: jest.fn(),
}));

const id = (digit: string) => digit.repeat(24);
const inquiryId = id('a');
const accountId = id('b');
const inquiryRoute = '/inquiries/' + inquiryId;
const reviewRoute = inquiryRoute + '/review';
const createdAt = '2026-12-14T04:00:00.000Z';
const row = {
  id: id('1'),
  stars: 4,
  text: 'The team explained the options.',
  createdAt,
};
const inquiry = {
  id: inquiryId,
  customerId: accountId,
  companyId: id('2'),
  businessId: id('3'),
  branchId: id('4'),
  serviceId: id('5'),
  branchServiceId: id('6'),
  createdAt,
  offering: {
    companyName: 'Harbour Plumbing',
    businessName: 'Pipes',
    branchName: 'Clifton branch',
    serviceName: 'Pipe inspection',
    price: { amount: '100.00', currencyCode: 'PKR' },
  },
};
const Stack = createNativeStackNavigator<AppStack>();
const nav = (children: React.ReactNode) =>
  renderUI(
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{ headerShown: false, animation: 'none' }}
      >
        {children}
      </Stack.Navigator>
    </NavigationContainer>,
  );
const form = () =>
  nav(
    <Stack.Screen
      name="InquiryReview"
      component={InquiryReviewScreen}
      initialParams={{ inquiryId }}
    />,
  );
const press = async (name: string) => {
  const control = await screen.findByRole('button', { name });
  await act(async () => fireEvent.press(control));
};

beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  useSession.setState({
    session: { state: 'active', role: 'CUSTOMER', accountId },
    online: true,
  });
});

test('validates rating and text, preserves a draft on failure, and shows only the server-confirmed result', async () => {
  const submittedInputs: unknown[] = [];
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    if (request.url === inquiryRoute) return schema.parse(inquiry);
    if (request.url === reviewRoute && request.method === 'POST') {
      submittedInputs.push(request.data);
      if (submittedInputs.length === 1) throw new ApiError('NETWORK');
      return schema.parse({ submitted: true, review: row });
    }
    return schema.parse({ submitted: false, review: null });
  });
  await form();
  await press('Submit review');
  expect(await screen.findByText('Choose a rating from 1 to 5.')).toBeTruthy();
  expect(screen.getByText(/Enter written feedback\./)).toBeTruthy();
  expect(submittedInputs).toHaveLength(0);

  fireEvent.press(screen.getByRole('radio', { name: '4 stars' }));
  fireEvent.changeText(
    screen.getByLabelText('Written feedback'),
    '  ' + row.text,
  );
  await press('Submit review');
  expect(await screen.findByText('Your feedback is still here.')).toBeTruthy();
  expect(screen.getByDisplayValue('  ' + row.text)).toBeTruthy();
  expect(screen.queryByText('Review submitted')).toBeNull();

  await press('Try again');
  expect(await screen.findByText(row.text)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Back to inquiry' })).toBeTruthy();
  expect(submittedInputs).toEqual([
    { stars: 4, text: row.text },
    { stars: 4, text: row.text },
  ]);
});

test('opening an already submitted hidden review shows a read-only state', async () => {
  jest
    .mocked(authorized)
    .mockImplementation(async (schema, request) =>
      schema.parse(
        request.url === inquiryRoute
          ? inquiry
          : { submitted: true, review: null },
      ),
    );
  await form();
  expect(
    await screen.findByText('This review is no longer available.'),
  ).toBeTruthy();
  expect(screen.queryByLabelText('Written feedback')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Submit review' })).toBeNull();
});

test('company feedback understands pagination and clears visible entries when a scope is revoked', async () => {
  useSession.setState({
    session: { state: 'active', role: 'MANAGER', accountId },
  });
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    expect(request.url).toBe('/company/feedback/BRANCH/' + inquiry.branchId);
    if (request.params.cursor === 'nextpage')
      throw new ApiError('FORBIDDEN', 403);
    return schema.parse({
      scopeName: 'Clifton branch',
      rating: { average: 4, count: 2 },
      items: [
        {
          ...row,
          offering: {
            branchName: 'Clifton branch',
            serviceName: 'Pipe inspection',
          },
        },
      ],
      page: { limit: 1, hasMore: true, nextCursor: 'nextpage' },
    });
  });
  await nav(
    <Stack.Screen
      name="CompanyFeedback"
      component={CompanyFeedbackScreen}
      initialParams={{ scope: 'BRANCH', id: inquiry.branchId }}
    />,
  );
  expect(await screen.findByText(row.text)).toBeTruthy();
  await press('Load more');
  expect(await screen.findByText('Feedback unavailable')).toBeTruthy();
  expect(screen.queryByText(row.text)).toBeNull();
  expect(
    queryClient.getQueriesData({ queryKey: ['company-feedback'] }),
  ).toEqual([]);
});

test('public review list displays unrated and empty states with a real browse request', async () => {
  jest.mocked(send).mockImplementation(async (schema, request) => {
    expect(request.url).toBe(
      '/public/companies/' + inquiry.companyId + '/reviews',
    );
    return schema.parse({
      scopeName: inquiry.offering.companyName,
      rating: { average: null, count: 0 },
      items: [],
      page: { limit: 20, hasMore: false, nextCursor: null },
    });
  });
  await nav(
    <Stack.Screen
      name="PublicReviews"
      component={PublicReviewsScreen}
      initialParams={{ scope: 'COMPANY', id: inquiry.companyId }}
    />,
  );
  expect(await screen.findByText('Not yet rated')).toBeTruthy();
  expect(screen.getByText('No reviews yet')).toBeTruthy();
});

test('opens the selected branch review and reuses the report key after failure', async () => {
  useSession.setState({
    session: { state: 'active', role: 'OWNER', accountId },
  });
  const posts: unknown[] = [];
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    if (request.url === '/reports') {
      posts.push(request.data);
      if (posts.length === 1) throw new ApiError('NETWORK');
      return schema.parse({
        id: id('9'),
        targetId: row.id,
        targetType: 'REVIEW',
        reason: 'Unrelated review',
        status: 'OPEN',
        createdAt,
        decidedAt: null,
        resultingTargetState: null,
      });
    }
    expect(request.url).toBe('/company/feedback/BRANCH/' + inquiry.branchId);
    return schema.parse({
      scopeName: 'Clifton branch',
      rating: { average: 4, count: 1 },
      items: [{ ...row, offering: inquiry.offering }],
      page: { limit: 20, hasMore: false, nextCursor: null },
    });
  });
  await nav(
    <>
      <Stack.Screen
        name="CompanyFeedback"
        component={CompanyFeedbackScreen}
        initialParams={{ scope: 'BRANCH', id: inquiry.branchId }}
      />
      <Stack.Screen name="SubmitReport" component={ReportFormScreen} />
    </>,
  );
  await press('Report');
  expect(await screen.findByText('Report review')).toBeTruthy();
  expect(screen.getByText(row.text)).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Reason'), 'Unrelated review');
  await press('Submit report');
  expect(screen.queryByText('Report received')).toBeNull();
  await press('Submit report');
  expect(await screen.findByText('Report received')).toBeTruthy();
  expect(posts[0]).toMatchObject({
    targetId: row.id,
    targetType: 'REVIEW',
    reason: 'Unrelated review',
    requestKey: expect.any(String),
  });
  expect(posts[1]).toEqual(posts[0]);
});

test('removes the selected review and blocks submission if branch access is revoked during reporting', async () => {
  useSession.setState({
    session: { state: 'active', role: 'MANAGER', accountId },
  });
  let allowed = true;
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    expect(request.url).toBe('/company/feedback/BRANCH/' + inquiry.branchId);
    if (!allowed) throw new ApiError('FORBIDDEN', 403);
    return schema.parse({
      scopeName: 'Clifton branch',
      rating: { average: 4, count: 1 },
      items: [{ ...row, offering: inquiry.offering }],
      page: { limit: 20, hasMore: false, nextCursor: null },
    });
  });
  await nav(
    <Stack.Screen
      name="SubmitReport"
      component={ReportFormScreen}
      initialParams={{
        title: 'Branch review',
        targetId: row.id,
        targetType: 'REVIEW',
        feedbackBranchId: inquiry.branchId,
      }}
    />,
  );
  fireEvent.changeText(
    await screen.findByLabelText('Reason'),
    'Unrelated review',
  );
  expect(screen.getByText(row.text)).toBeTruthy();
  allowed = false;
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: ['company-feedback'] });
  });
  expect(await screen.findByText(/Review unavailable/)).toBeTruthy();
  expect(screen.queryByText(row.text)).toBeNull();
  expect(screen.queryByLabelText('Reason')).toBeNull();
  expect(screen.getByRole('button', { name: 'Submit report' })).toBeDisabled();
  expect(
    queryClient.getQueriesData({ queryKey: ['company-feedback'] }),
  ).toEqual([]);
});
