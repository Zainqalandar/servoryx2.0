import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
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
import type { AppStack } from '../src/app/navigation/types';
import { PublicReviewsScreen } from '../src/features/reviews/FeedbackScreen';
import {
  PublicShowcaseScreen,
  ShowcaseDetailScreen,
} from '../src/features/showcase/ShowcaseScreens';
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
const electricBusiness = {
  id: id('7'),
  name: 'Wiring',
  type: 'ELECTRICAL' as const,
};
const electricBranch = {
  ...branch,
  id: id('8'),
  name: 'Islamabad Branch',
  city: 'Islamabad',
  location: { latitude: 33.69, longitude: 73.01 },
  business: electricBusiness,
};
const cliftonService = {
  ...service,
  branchId: nextBranch.id,
  branchServiceId: id('9'),
  effectivePrice: { amount: '1500.00', currencyCode: 'PKR' },
};
const page = <T,>(items: T[], cursor: string | null = null) => ({
  items,
  page: { limit: 20, nextCursor: cursor, hasMore: !!cursor },
});
const originalMaps = publicConfig.mapsAvailable;
const reviewUrl = `/public/companies/${company.id}/reviews`;
const portfolioUrl = `/public/showcase/portfolio/COMPANY/${company.id}`;
const photo = {
  assetId: 'published-photo',
  resourceType: 'image',
  visibility: 'PUBLIC',
};
const project = {
  id: id('a'),
  caption: 'Panel inspection\nDemo project · Karachi Saddar. Inspection photo.',
  media: [photo, { ...photo, assetId: 'second-published-photo' }],
  createdAt: '2026-12-13T11:00:00.000Z',
};
const feedback = {
  id: id('b'),
  text: 'The technician explained the repair options.',
  stars: 5,
  createdAt: '2026-12-14T11:00:00.000Z',
};

function response(config: AxiosRequestConfig) {
  switch (config.url) {
    case '/public/branches':
      return config.params.cursor
        ? page([nextBranch])
        : page([branch], 'more_data');
    case `/public/branches/${branch.id}`:
      return branch;
    case `/public/branches/${nextBranch.id}`:
      return nextBranch;
    case `/public/branches/${electricBranch.id}`:
      return electricBranch;
    case `/public/branches/${electricBranch.id}/services`:
      return page([]);
    case `/public/branches/${nextBranch.id}/services`:
      return page([cliftonService]);
    case `/public/branches/${nextBranch.id}/services/${service.serviceId}`:
      return cliftonService;
    case `/public/branches/${branch.id}/services`:
      return page(!config.params.search || service.name.toLowerCase().includes(config.params.search)
        ? [service] : []);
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
        businesses: [business, electricBusiness],
        rating,
      };
    case `/public/companies/${company.id}/branches`: {
      const all = [branch, nextBranch, electricBranch].map(item => ({
        ...item,
        serviceCount: 1,
      }));
      return {
        ...page(
          all.filter(
            item =>
              !config.params.businessType ||
              item.business.type === config.params.businessType,
          ),
        ),
        selected:
          all.find(item => item.id === config.params.selectedBranchId) ?? null,
        summary: { total: 3, cities: 2, electrical: 1, plumbing: 2 },
      };
    }
    case `/public/businesses/${business.id}`:
      return { ...business, company, description: 'Leak repairs.', rating };
    case `/public/businesses/${business.id}/branches`:
      return page([branch]);
    case reviewUrl:
      const reviews = [
        feedback,
        ...['d', 'e', 'f', '0'].map(digit => ({
          ...feedback,
          id: id(digit),
          text: 'Additional feedback ' + digit,
        })),
      ];
      return {
        ...page(
          reviews.slice(0, config.params.limit),
          config.params.limit ? 'more_reviews' : null,
        ),
        scopeName: company.name,
        rating: { average: 4.6, count: 5 },
      };
    case portfolioUrl:
      return {
        ...page([
          project,
          { ...project, id: id('c'), caption: 'Kitchen mixer replacement' },
        ]),
        scopeName: company.name,
      };
    case `${portfolioUrl}/${project.id}`:
      return { scopeName: company.name, item: project };
    case '/media/published-photo/access':
    case '/media/second-published-photo/access':
      return {
        url: 'https://api.cloudinary.com/v1_1/test/image/download?expires_at=2099',
        expiresAt: '2099-12-15T11:00:00.000Z',
        mimeType: 'image/webp',
      };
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
const tab = async (name: string) => {
  const item = await screen.findByRole('tab', { name });
  await act(async () => fireEvent.press(item));
};
const openExplore = () =>
  renderUI(
    <NavigationContainer>
      <ExploreNavigator />
    </NavigationContainer>,
  );

const Root = createNativeStackNavigator<AppStack>();

test('company tabs use public branch counts, bounded previews and the full reviews and portfolio routes', async () => {
  await renderUI(
    <NavigationContainer>
      <Root.Navigator screenOptions={{ headerShown: false }}>
        <Root.Screen name="Session" component={ExploreNavigator} />
        <Root.Screen name="PublicReviews" component={PublicReviewsScreen} />
        <Root.Screen name="PublicShowcase" component={PublicShowcaseScreen} />
        <Root.Screen name="ShowcaseDetail" component={ShowcaseDetailScreen} />
      </Root.Navigator>
    </NavigationContainer>,
  );
  await press('View company Harbor Services, Garden Branch');
  await tab('About');
  expect(
    await screen.findByText('Plumbing services across Karachi.'),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: 'Pipe maintenance · Plumbing' }),
  ).toHaveProp('accessibilityHint', '2 branches');
  expect(
    screen.getByRole('button', { name: 'Call +92211234567' }),
  ).toBeOnTheScreen();
  expect(sendMock).not.toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ url: reviewUrl }),
  );
  await tab('Reviews');
  expect(await screen.findByText(feedback.text)).toBeOnTheScreen();
  expect(
    screen.getByText('5 reviews from customer inquiries'),
  ).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      url: reviewUrl,
      params: { cursor: null, limit: 3 },
    }),
  );
  await press('View all 5 reviews');
  expect(await screen.findByText('5 reviews')).toBeOnTheScreen();
  await press('Go back');
  await tab('Portfolio');
  expect(await screen.findByText(/Karachi Saddar ·/)).toBeOnTheScreen();
  expect(
    screen.getByRole('button', { name: 'View project Panel inspection' }),
  ).toHaveProp('accessibilityHint', '2 photos');
  expect(screen.getByText('Kitchen mixer replacement')).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      url: portfolioUrl,
      params: { cursor: null, limit: 3 },
    }),
  );
  await press('View project Panel inspection');
  expect(await screen.findByText(project.caption)).toBeOnTheScreen();
  await press('Go back');
  await press('View full portfolio');
  expect(sendMock).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ url: portfolioUrl, params: { cursor: null } }),
  );
});

test('company previews recover from a failed request and use honest empty states', async () => {
  let reviewsFailed = true;
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === reviewUrl) {
      if (reviewsFailed) throw new ApiError('NETWORK');
      return schema.parse({ ...page([]), scopeName: company.name, rating });
    }
    if (config.url === portfolioUrl)
      return schema.parse({ ...page([]), scopeName: company.name });
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await tab('Reviews');
  expect(
    await screen.findByText('Could not load company reviews'),
  ).toBeOnTheScreen();
  reviewsFailed = false;
  await press('Try again');
  expect(await screen.findByText('No reviews yet')).toBeOnTheScreen();
  await tab('Portfolio');
  expect(
    await screen.findByText('No portfolio projects yet'),
  ).toBeOnTheScreen();
  expect(
    screen.queryByRole('button', { name: 'View full portfolio' }),
  ).toBeNull();
});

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

test('opens the company directly, preserves the entry branch, and keeps service and inquiry context on Back', async () => {
  await openExplore();
  await press('Search branches');
  await press('View company Harbor Services, Garden Branch');
  expect(await screen.findByText('Selected from Explore')).toBeOnTheScreen();
  expect(screen.getByText('3 branches across 2 cities')).toBeOnTheScreen();
  expect(screen.getByText('19 employees')).toBeOnTheScreen();
  await press('View services');
  expect(await screen.findByText('Selected branch')).toBeOnTheScreen();
  await press('View service Leak inspection');
  expect(await screen.findByText('PKR 0.00')).toBeOnTheScreen();
  expect(screen.getByText('Garden Branch · Harbor Services')).toBeOnTheScreen();
  await press('Contact company');
  expect(await screen.findByText('New inquiry')).toBeOnTheScreen();
  expect(screen.getByLabelText('Describe the problem')).toBeOnTheScreen();
  await press('Go back');
  await press('Go back');
  await press('View branch details');
  expect(await screen.findByText('22:00–02:00 (next day)')).toBeOnTheScreen();
  expect(screen.getByText('Garden, Clifton')).toBeOnTheScreen();
  await press('Go back');
  await press('Go back');
  await tab('About');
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
  expect(screen.getByText('Listed price')).toBeOnTheScreen();
  expect(screen.getByText('PKR 0.00')).toBeOnTheScreen();
});

test('company OSM map needs no Google key and shares branch selection with the list', async () => {
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await choose('Electrical, 1 branch');
  expect(await screen.findByText('Islamabad Branch')).toBeOnTheScreen();
  await choose('All, 3 branches');
  await choose('Map');
  const map = await screen.findByTestId('company-osm-map');
  expect(screen.getByTestId('company-osm-camera').props.initialViewState.bounds)
    .toEqual([67.01, 24.82, 73.01, 33.69]);
  expect(
    screen.getByTestId('company-branch-labels').props.data.features.map(
      (feature: { properties: { label: string } }) => feature.properties.label,
    ),
  ).toEqual([branch.name, nextBranch.name, electricBranch.name]);
  expect(
    screen
      .getAllByTestId('company-osm-marker')
      .map(marker => marker.props.lngLat),
  ).toEqual(
    [branch, nextBranch, electricBranch].map(({ location }) => [
      location.longitude,
      location.latitude,
    ]),
  );
  expect(screen.getByText('© OpenStreetMap contributors')).toBeOnTheScreen();
  await act(async () =>
    fireEvent(map, 'didFinishRenderingMapFully'),
  );
  await act(async () =>
    fireEvent(map, 'regionDidChange', {
      nativeEvent: { bounds: [65, 23, 75, 35], zoom: 6 },
    }),
  );
  const { mockCompanyCamera } = jest.requireMock('@maplibre/maplibre-react-native');
  mockCompanyCamera.easeTo.mockClear();
  await press('Zoom in');
  await press('Zoom in');
  expect(mockCompanyCamera.easeTo.mock.calls.map(([move]: [
    { center: number[]; zoom: number },
  ]) => [move.center, move.zoom])).toEqual([
    [[branch.location.longitude, branch.location.latitude], 7],
    [[branch.location.longitude, branch.location.latitude], 8],
  ]);
  await press('Show all branch locations');
  expect(mockCompanyCamera.fitBounds).toHaveBeenLastCalledWith(
    [67.01, 24.82, 73.01, 33.69],
    expect.objectContaining({ padding: expect.any(Object) }),
  );
  const grouped = screen.getAllByTestId('company-osm-marker');
  expect(grouped).toHaveLength(2);
  const labels = screen.getByTestId('company-branch-labels');
  const groupLabel = labels.props.data.features[0];
  expect(groupLabel.properties.label).toBe(
    `${branch.name}\n${nextBranch.name}`,
  );
  await act(async () =>
    fireEvent(labels, 'press', { nativeEvent: { features: [groupLabel] } }),
  );
  expect(screen.getByText('Nearby locations')).toBeOnTheScreen();
  await press('Clifton Branch');
  await choose('List');
  expect(await screen.findByText('Clifton Branch')).toBeOnTheScreen();
  await press('View services');
  expect(await screen.findByText('PKR 1,500.00')).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByText('Clifton Branch')).toBeOnTheScreen();
  await press('Go back');
  expect(
    await screen.findByRole('button', {
      name: 'View company Harbor Services, Garden Branch',
    }),
  ).toBeOnTheScreen();
});

test('the service chooser opens the map centered on the selected branch and preserves back navigation', async () => {
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await choose('Electrical, 1 branch');
  await press('View services');
  expect(await screen.findByText('Choose a service')).toBeOnTheScreen();
  await press('Show Islamabad Branch on map');
  expect(await screen.findByTestId('company-osm-map')).toBeOnTheScreen();
  expect(screen.getByTestId('company-osm-camera').props.initialViewState).toEqual({
    center: [electricBranch.location.longitude, electricBranch.location.latitude],
    zoom: 15,
  });
  await press('Go back');
  expect(await screen.findByText('Choose a service')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Show Islamabad Branch on map' }))
    .toBeOnTheScreen();
});

test('Explore opens the highlighted branch and service search recovers from no matches', async () => {
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await press('View services');
  const search = await screen.findByLabelText('Search services');
  await act(async () => {
    fireEvent.changeText(search, 'unavailable');
    fireEvent(search, 'submitEditing');
  });
  expect(await screen.findByText('No matching services')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'View service Leak inspection' })).toBeNull();
  await press('Clear search');
  await press('View service Leak inspection');
  expect(await screen.findByText('PKR 0.00')).toBeOnTheScreen();
});

test('company map offers retry and the list if tiles cannot load', async () => {
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await choose('Map');
  const map = await screen.findByTestId('company-osm-map');
  await act(async () => fireEvent(map, 'didFailLoadingMap'));
  expect(screen.getByText('Map is unavailable')).toBeOnTheScreen();
  await press('Retry map');
  const retriedMap = await screen.findByTestId('company-osm-map');
  await act(async () => fireEvent(retriedMap, 'didFailLoadingMap'));
  await press('Show branch list');
  expect(await screen.findByText('Garden Branch')).toBeOnTheScreen();
});

test('keeps the real result list accessible when maps are missing', async () => {
  await openExplore();
  await press('Search branches');
  await choose('Map');
  expect(await screen.findByText('Map is unavailable')).toBeOnTheScreen();
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  await press('Show branch list');
  expect(
    await screen.findByRole('button', {
      name: 'View company Harbor Services, Garden Branch',
    }),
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
    await screen.findByRole('button', {
      name: 'View company Harbor Services, Clifton Branch',
    }),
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
    await screen.findByRole('button', {
      name: 'View company Harbor Services, Garden Branch',
    }),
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

test('recovers a failed search to an empty result and treats company 404 as unavailable', async () => {
  sendMock.mockImplementation(async (schema, config) => {
    if (config.params?.limit === 20) throw new ApiError('NETWORK');
    if (config.url === `/public/companies/${company.id}`)
      throw new ApiError('NOT_FOUND', 404);
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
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
