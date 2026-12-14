import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { AxiosRequestConfig } from 'axios';
import { renderUI } from './support/render';
import { ExploreNavigator } from '../src/features/discovery/ExploreNavigator';
import { BranchMap } from '../src/features/discovery/BranchMap';
import { publicConfig } from '../src/config/publicConfig';
import { ApiError, send } from '../src/services/http';
import { queryClient } from '../src/services/queryClient';
import type {
  PublicBranch,
  PublicService,
} from '../src/features/discovery/discoveryApi';

jest.mock('../src/services/http', () => ({
  ...jest.requireActual('../src/services/http'),
  send: jest.fn(),
}));

const sendMock = jest.mocked(send);
const id = (digit: string) => digit.repeat(24);
const company = {
  id: id('1'),
  name: 'Harbor Services',
  verified: true as const,
  logo: null,
};
const business = {
  id: id('2'),
  type: 'PLUMBING' as const,
  name: 'Pipe maintenance',
};
const rating = { average: null, count: 0 };
const service: PublicService = {
  serviceId: id('4'),
  branchServiceId: id('5'),
  companyId: company.id,
  businessId: business.id,
  branchId: id('3'),
  name: 'Leak inspection',
  priceSource: 'OVERRIDE',
  effectivePrice: { amount: '0.00', currencyCode: 'PKR' },
  description: 'Inspect indoor pipes for leaks.',
  image: null,
};
const branch: PublicBranch = {
  id: service.branchId,
  name: 'Garden Branch',
  address: 'Garden Road',
  contactPhone: null,
  countryCode: 'PK',
  city: 'Karachi',
  serviceAreas: ['Garden', 'Clifton'],
  location: { latitude: 24.86, longitude: 67.01 },
  timezone: 'Asia/Karachi',
  priceCurrencyCode: 'PKR',
  workingHours: Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    intervals:
      weekday === 6 ? [{ open: '22:00', close: '02:00', overnight: true }] : [],
  })),
  rating,
  company,
  business,
  servicePreview: service,
};
const nextBranch = {
  ...branch,
  id: id('6'),
  name: 'Clifton Branch',
  location: { latitude: 24.82, longitude: 67.06 },
};
const page = <T,>(items: T[], cursor: string | null = null) => ({
  items,
  page: { limit: 20, nextCursor: cursor, hasMore: !!cursor },
});
const originalMaps = publicConfig.mapsAvailable;

function response(config: AxiosRequestConfig) {
  switch (config.url) {
    case '/public/branches':
      return config.params.cursor
        ? page([nextBranch])
        : page([branch], 'more_data');
    case `/public/branches/${branch.id}`:
      return branch;
    case `/public/branches/${branch.id}/services`:
      return page([service]);
    case `/public/branches/${branch.id}/services/${service.serviceId}`:
      return service;
    case `/public/companies/${company.id}`:
      return {
        ...company,
        cover: null,
        address: 'Garden Road',
        contactEmail: null,
        contactPhone: '+92211234567',
        description: 'Plumbing services across Karachi.',
        employeeCount: 19,
        businesses: [business],
        rating,
      };
    case `/public/businesses/${business.id}`:
      return { ...business, company, description: 'Leak repairs.', rating };
    case `/public/businesses/${business.id}/branches`:
      return page([branch]);
    default:
      throw new ApiError('NOT_FOUND', 404);
  }
}

beforeEach(() => {
  queryClient.clear();
  sendMock.mockReset();
  sendMock.mockImplementation(async (schema, config) =>
    schema.parse(response(config)),
  );
  jest.mocked(Geolocation.getCurrentPosition).mockReset();
  publicConfig.mapsAvailable = false;
});
afterEach(() => {
  publicConfig.mapsAvailable = originalMaps;
  jest.restoreAllMocks();
});

const press = async (name: string | RegExp) => {
  const item = await screen.findByRole('button', { name });
  await act(async () => fireEvent.press(item));
};
const choose = async (name: string) => {
  const item = await screen.findByRole('radio', { name });
  await act(async () => fireEvent.press(item));
};
const openExplore = () =>
  renderUI(
    <NavigationContainer>
      <ExploreNavigator />
    </NavigationContainer>,
  );

test('normalizes manual filters, validates input, paginates, and retains editable filters on back', async () => {
  await openExplore();
  await press(/Choose search location/);
  fireEvent.changeText(screen.getByLabelText('Country code'), '451');
  await press('Show branches');
  expect(
    await screen.findByText(/Enter a two-letter country code/),
  ).toBeOnTheScreen();
  fireEvent.changeText(screen.getByLabelText('Country code'), 'gb');
  fireEvent.changeText(screen.getByLabelText('City'), ' London ');
  fireEvent.changeText(screen.getByLabelText('Service area'), ' Central ');
  await choose('Electrical');
  await press('Show branches');
  expect(
    await screen.findByText('Electrical · London · GB · Central'),
  ).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      url: '/public/branches',
      params: {
        countryCode: 'GB',
        businessType: 'ELECTRICAL',
        city: 'London',
        serviceArea: 'Central',
        limit: 20,
      },
    }),
  );
  await press('Load more');
  expect(await screen.findByText('2 branches shown')).toBeOnTheScreen();
  await press('Edit filters');
  expect(screen.getByLabelText('City')).toHaveDisplayValue('London');
  await press('Go back');
  expect(await screen.findByText('2 branches shown')).toBeOnTheScreen();
  await press('Edit filters');
  fireEvent.changeText(screen.getByLabelText('Service area'), 'South');
  await press('Show branches');
  expect(
    await screen.findByText('Electrical · London · GB · South'),
  ).toBeOnTheScreen();
  expect(await screen.findByText('1 branch shown')).toBeOnTheScreen();
  await press('Go back');
  expect(
    await screen.findByRole('button', {
      name: /Choose search location, London.*South/,
    }),
  ).toBeOnTheScreen();
});

test('opens the service in branch context and follows company/business links with native stack back', async () => {
  await openExplore();
  await press('Search branches');
  await press('View branch Garden Branch');
  expect(await screen.findByText('22:00–02:00 (next day)')).toBeOnTheScreen();
  expect(screen.getByText('Garden, Clifton')).toBeOnTheScreen();
  await press('View service Leak inspection');
  expect(await screen.findByText('PKR 0.00')).toBeOnTheScreen();
  expect(screen.getByText('Garden Branch · Harbor Services')).toBeOnTheScreen();
  await press('Contact company');
  expect(await screen.findByText('New inquiry')).toBeOnTheScreen();
  expect(screen.getByLabelText('Describe the problem')).toBeOnTheScreen();
  await press('Go back');
  await press('Go back');
  await press('View company Harbor Services');
  expect(await screen.findByText('19 employees')).toBeOnTheScreen();
  await press('Pipe maintenance · Plumbing');
  expect(
    await screen.findByRole('button', { name: 'View portfolio' }),
  ).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByText('19 employees')).toBeOnTheScreen();
  await press('Contact company');
  expect(await screen.findByText('Choose a branch')).toBeOnTheScreen();
  await press('Select branch Garden Branch');
  expect(await screen.findByText('Choose a service')).toBeOnTheScreen();
  await press('Select service Leak inspection');
  expect(await screen.findByText('New inquiry')).toBeOnTheScreen();
  expect(screen.getByText('Listed price · PKR 0.00')).toBeOnTheScreen();
});

test('keeps the real result list accessible when maps are missing', async () => {
  await openExplore();
  await press('Search branches');
  await choose('Map');
  expect(await screen.findByText('Map is unavailable')).toBeOnTheScreen();
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  await press('Show branch list');
  expect(
    await screen.findByRole('button', { name: 'View branch Garden Branch' }),
  ).toBeOnTheScreen();
});

test('uses each saved marker, requests location only on demand, and recovers from denial', async () => {
  publicConfig.mapsAvailable = true;
  const permission = jest
    .spyOn(PermissionsAndroid, 'request')
    .mockResolvedValue(PermissionsAndroid.RESULTS.DENIED);
  jest
    .mocked(Geolocation.getCurrentPosition)
    .mockImplementation((_success, failure) =>
      failure?.({
        code: 1,
        message: 'Denied',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      }),
    );
  await openExplore();
  await press('Search branches');
  await press('Load more');
  await choose('Map');
  expect(permission).not.toHaveBeenCalled();
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  const map = await screen.findByTestId('native-map');
  expect(
    screen
      .getAllByTestId('saved-marker')
      .map(marker => marker.props.coordinate),
  ).toEqual([branch.location, nextBranch.location]);
  await act(async () =>
    fireEvent(map, Platform.OS === 'android' ? 'mapLoaded' : 'mapReady'),
  );
  await act(async () =>
    fireEvent.press(screen.getAllByTestId('saved-marker')[1]),
  );
  expect(
    await screen.findByRole('button', { name: 'View branch Clifton Branch' }),
  ).toBeOnTheScreen();
  await press('Use my location');
  expect(
    await screen.findByText('Location access unavailable'),
  ).toBeOnTheScreen();
  if (Platform.OS === 'android')
    expect(permission).toHaveBeenCalledWith(
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
    );
  else expect(Geolocation.getCurrentPosition).toHaveBeenCalledTimes(1);
  await choose('List');
  expect(
    await screen.findByRole('button', { name: 'View branch Garden Branch' }),
  ).toBeOnTheScreen();
});

test('offers map retry and list navigation after the provider stops responding', async () => {
  jest.useFakeTimers();
  publicConfig.mapsAvailable = true;
  const showList = jest.fn();
  const rendered = await renderUI(
    <BranchMap items={[branch]} open={jest.fn()} showList={showList} online />,
  );
  try {
    expect(screen.getByTestId('native-map')).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(12000));
    expect(screen.getByText('Map is unavailable')).toBeOnTheScreen();
    await press('Show branch list');
    expect(showList).toHaveBeenCalledTimes(1);
    await press('Retry map');
    expect(screen.getByTestId('native-map')).toBeOnTheScreen();
  } finally {
    await rendered.unmountAsync();
    jest.useRealTimers();
  }
});

test('recovers a failed search to an empty result and treats branch 404 as unavailable', async () => {
  sendMock.mockImplementation(async (schema, config) => {
    if (config.params?.limit === 20) throw new ApiError('NETWORK');
    if (config.url === `/public/branches/${branch.id}`)
      throw new ApiError('NOT_FOUND', 404);
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View branch Garden Branch');
  expect(
    await screen.findByText('This listing is unavailable'),
  ).toBeOnTheScreen();
  await press('Go back');
  await press('Search branches');
  expect(await screen.findByText('Could not load branches')).toBeOnTheScreen();
  sendMock.mockImplementation(async (schema, config) =>
    schema.parse(config.params?.limit === 20 ? page([]) : response(config)),
  );
  await press('Try again');
  await waitFor(() =>
    expect(screen.getByText('No matching branches')).toBeOnTheScreen(),
  );
});
