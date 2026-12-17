import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { AppStack } from '../src/app/navigation/types';
import { AnalyticsScreen } from '../src/features/analytics/AnalyticsScreen';
import type { AnalyticsData } from '../src/features/analytics/api';
import { ApiError } from '../src/services/http';
import { queryClient } from '../src/services/queryClient';
import { authorized, useSession } from '../src/services/session';
import { renderUI } from './support/render';

jest.mock('../src/services/session', () => ({
  ...jest.requireActual('../src/services/session'),
  authorized: jest.fn(),
  restoreSession: jest.fn().mockResolvedValue(undefined),
}));

const Stack = createNativeStackNavigator<AppStack>();
const id = 'a'.repeat(24);
const otherId = 'b'.repeat(24);
const target = { scope: 'BRANCH' as const, id };
const scope = {
  ...target,
  name: 'Clifton branch',
  companyName: 'Harbour Plumbing',
  businessName: 'Pipes',
};
const emptyViews = {
  total: 0,
  company: 0,
  business: 0,
  branch: 0,
  service: 0,
  product: 0,
  portfolio: 0,
};

function renderAnalytics(selection: AppStack['Analytics'] = target) {
  return renderUI(
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{ headerShown: false, animation: 'none' }}
      >
        <Stack.Screen
          name="Analytics"
          component={AnalyticsScreen}
          initialParams={selection}
        />
      </Stack.Navigator>
    </NavigationContainer>,
  );
}
async function press(
  name: string | RegExp,
  role: 'button' | 'radio' = 'button',
) {
  await act(async () =>
    fireEvent.press(await screen.findByRole(role, { name })),
  );
}
function analyticsResponse(
  period: { from: string; to: string },
  active: boolean,
  selection: AnalyticsData['scope'] = scope,
) {
  const days = (Date.parse(period.to) - Date.parse(period.from)) / 86_400_000;
  return {
    scope: selection,
    period: { ...period, timezone: 'UTC' },
    views: active ? { ...emptyViews, total: 3, service: 3 } : emptyViews,
    inquiries: active ? 1 : 0,
    enabledServices: 2,
    rating: active ? { count: 1, average: 4 } : { count: 0, average: null },
    trend: Array.from({ length: days }, (_, index) => ({
      date: new Date(Date.parse(period.from) + 86_400_000 * index)
        .toISOString()
        .slice(0, 10),
      views: active && index === 0 ? 3 : 0,
      inquiries: active && index === 0 ? 1 : 0,
      reviews: active && index === 0 ? 1 : 0,
    })),
  };
}
beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  useSession.setState({
    session: { state: 'active', role: 'MANAGER', accountId: 'c'.repeat(24) },
    online: true,
  });
});

test('shows server metrics and accessible daily values, then loads the chosen UTC period', async () => {
  const spans: number[] = [];
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    expect(request.url).toBe('/company/analytics/BRANCH/' + id);
    const { from, to } = request.params;
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
    spans.push(days);
    return schema.parse(analyticsResponse({ from, to }, days !== 7));
  });
  await renderAnalytics();
  expect(await screen.findByText('Clifton branch')).toBeTruthy();
  expect(screen.getByText('4.0 / 5')).toBeTruthy();
  expect(screen.getByText('Service detail · 3')).toBeTruthy();
  await press('Chart metric: Views');
  await press('Inquiries', 'radio');
  expect(
    screen.getByLabelText(/Inquiries by UTC day. Daily maximum 1/),
  ).toBeTruthy();
  await press('View daily values');
  expect(
    await screen.findByLabelText(/UTC: 3 views, 1 inquiry, 1 visible review/),
  ).toBeTruthy();
  expect(
    screen.getAllByLabelText(/UTC: 0 views, 0 inquiries, 0 visible reviews/)
      .length,
  ).toBeGreaterThan(0);
  expect(
    screen.getByLabelText('Total: 3 views, 1 inquiry, 1 visible review'),
  ).toBeTruthy();
  await press('Close');
  await press(/Period: Last 30 days/);
  await press(/^Last 7 days, /, 'radio');
  expect(await screen.findByText('No activity in this period')).toBeTruthy();
  expect(screen.getByText('Unrated')).toBeTruthy();
  expect(screen.getByText('2')).toBeTruthy();
  expect(screen.queryByText('4.0 / 5')).toBeNull();
  expect(spans).toEqual([30, 7]);
});

test('retries transient failures, removes revoked scope data and opens a current permitted branch', async () => {
  let step: 'network' | 'allowed' | 'revoked' = 'network';
  const remaining = { ...scope, id: otherId, name: 'Garden branch' };
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    if (request.url === '/company/analytics/scopes') {
      expect(request.params.level).toBe('BRANCH');
      return schema.parse({
        items: [remaining],
        page: { limit: 20, hasMore: false, nextCursor: null },
      });
    }
    if (request.url?.endsWith(id)) {
      if (step === 'network') throw new ApiError('NETWORK');
      if (step === 'revoked') throw new ApiError('FORBIDDEN', 403);
      return schema.parse(analyticsResponse(request.params, true));
    }
    expect(request.url).toBe('/company/analytics/BRANCH/' + otherId);
    return schema.parse(analyticsResponse(request.params, false, remaining));
  });
  await renderAnalytics();
  expect(await screen.findByText('Couldn’t load analytics')).toBeTruthy();
  expect(
    screen.getByRole('button', { name: /Period: Last 30 days/ }),
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Change scope' })).toBeTruthy();
  expect(screen.queryByText('Analytics access changed')).toBeNull();
  step = 'allowed';
  await press('Try again');
  expect(await screen.findByText('Clifton branch')).toBeTruthy();
  await press('View daily values');
  expect(
    await screen.findByRole('header', { name: 'Daily values' }),
  ).toBeTruthy();
  step = 'revoked';
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: ['analytics'] });
  });
  expect(await screen.findByText('Analytics access changed')).toBeTruthy();
  expect(screen.queryByRole('header', { name: 'Daily values' })).toBeNull();
  expect(screen.queryByText('Clifton branch')).toBeNull();
  expect(screen.queryByRole('button', { name: /^Period:/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  await waitFor(() => {
    expect(
      queryClient.getQueriesData({ queryKey: ['analytics'] }),
    ).toHaveLength(0);
  });
  await press('Choose scope');
  expect(
    await screen.findByRole('radio', {
      name: 'Garden branch, Harbour Plumbing, Pipes',
    }),
  ).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Company' })).toBeNull();
  expect(screen.queryByRole('radio', { name: /Clifton branch/ })).toBeNull();
  await press('Garden branch, Harbour Plumbing, Pipes', 'radio');
  expect(await screen.findByText('Garden branch')).toBeTruthy();
  expect(screen.queryByText('Analytics access changed')).toBeNull();
});

test('uses the Owner company entry and switches to an explicitly listed branch', async () => {
  useSession.setState({
    session: { state: 'active', role: 'OWNER', accountId: 'c'.repeat(24) },
  });
  const company = {
    ...scope,
    scope: 'COMPANY' as const,
    id: otherId,
    name: scope.companyName,
    businessName: null,
  };
  const list = jest.fn();
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    if (request.url === '/company/analytics/scopes') {
      list(request.params.level);
      return schema.parse({
        items: request.params.level === 'COMPANY' ? [company] : [scope],
        page: { limit: 20, hasMore: false, nextCursor: null },
      });
    }
    const selected = request.url?.endsWith(otherId) ? company : scope;
    return schema.parse(analyticsResponse(request.params, true, selected));
  });
  await renderAnalytics(company);
  expect(await screen.findByText('Company scope')).toBeTruthy();
  await press(/Choose scope. Harbour Plumbing/);
  expect(
    await screen.findByRole('radio', {
      name: 'Harbour Plumbing',
      checked: true,
    }),
  ).toBeTruthy();
  await press('Branch');
  expect(await screen.findByText('Pipes')).toBeTruthy();
  await press('Clifton branch, Harbour Plumbing, Pipes', 'radio');
  expect(await screen.findByText('Clifton branch')).toBeTruthy();
  expect(list.mock.calls).toEqual([['COMPANY'], ['BRANCH']]);
  expect(
    queryClient.getQueriesData({
      queryKey: ['analytics', 'c'.repeat(24), 'dashboard', 'COMPANY'],
    }),
  ).toHaveLength(0);
});
