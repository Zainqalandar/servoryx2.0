import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { AppStack } from '../src/app/navigation/types';
import { AnalyticsScreen } from '../src/features/analytics/AnalyticsScreen';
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

function renderAnalytics() {
  return renderUI(
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{ headerShown: false, animation: 'none' }}
      >
        <Stack.Screen
          name="Analytics"
          component={AnalyticsScreen}
          initialParams={target}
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
  selection = scope,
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
  await press('View daily values');
  expect(
    await screen.findByText('3 views · 1 inquiry · 1 visible review'),
  ).toBeTruthy();
  await press('Close');
  await press(/Period: Last 30 days/);
  await press('Last 7 days', 'radio');
  expect(await screen.findByText('No activity in this period')).toBeTruthy();
  expect(screen.getByText('Unrated')).toBeTruthy();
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
  expect(await screen.findByText('Could not load analytics')).toBeTruthy();
  step = 'allowed';
  await press('Try again');
  expect(await screen.findByText('Clifton branch')).toBeTruthy();
  step = 'revoked';
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: ['analytics'] });
  });
  expect(await screen.findByText('Analytics access changed')).toBeTruthy();
  expect(screen.queryByText('Clifton branch')).toBeNull();
  await waitFor(() => {
    expect(queryClient.getQueriesData({ queryKey: ['analytics'] })).toHaveLength(0);
  });
  await press('Refresh access');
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
