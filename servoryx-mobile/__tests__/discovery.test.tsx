import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AccessibilityInfo, Animated, Dimensions, FlatList, PermissionsAndroid } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { AxiosRequestConfig } from 'axios';
import { renderUI } from './support/render';
import { ExploreNavigator } from '../src/features/discovery/ExploreNavigator';
import { ExploreToolbar } from '../src/features/discovery/ExploreHeader';
import { BranchMap } from '../src/features/discovery/BranchMap';
import { branchHours } from '../src/features/discovery/branchHours';
import { publicConfig } from '../src/config/publicConfig';
import { ApiError, send } from '../src/services/http';
import { discoveryApi } from '../src/features/discovery/discoveryApi';
import { queryClient } from '../src/services/queryClient';
import { useSession,authorized } from '../src/services/session';
import { preferences } from '../src/services/storage';
import type { AppStack } from '../src/app/navigation/types';
import type {
  PublicBranch,
  PublicService,
} from '../src/features/discovery/discoveryApi';

jest.mock('../src/services/http', () => ({
  ...jest.requireActual('../src/services/http'),
  send: jest.fn(),
}));
jest.mock('../src/services/session', () => ({
  ...jest.requireActual('../src/services/session'),
  authorized:jest.fn(),
  restoreSession: jest.fn().mockResolvedValue(undefined),
}));

const sendMock = jest.mocked(send);

test('loads published Lahore coverage when the branch coverage endpoint is missing', async () => {
  const signal = new AbortController().signal;
  const results = {
    items: [{ key: 'johar town', name: 'Johar Town' }],
    truncated: false,
  };
  sendMock.mockReset();
  sendMock.mockRejectedValueOnce(new ApiError('NOT_FOUND', 404)).mockResolvedValueOnce(results);

  await expect(discoveryApi.branchCoverageAreas('lahore', 'johar', signal))
    .resolves.toEqual({ ...results, source: 'published' });
  expect(sendMock.mock.calls.map(([, request]) => request)).toEqual([
    { url: '/public/branch-coverage-areas', params: { cityKey: 'lahore', q: 'johar' }, signal },
    { url: '/public/explore/areas', params: { cityKey: 'lahore', q: 'johar' }, signal },
  ]);

  const unavailable = new ApiError('UNAVAILABLE', 503);
  sendMock.mockClear();
  sendMock.mockRejectedValueOnce(unavailable);
  await expect(discoveryApi.branchCoverageAreas('lahore', 'johar', signal)).rejects.toBe(unavailable);
  expect(sendMock).toHaveBeenCalledTimes(1);
});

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
const customerId = id('a');
const karachi = { key: 'karachi', name: 'Karachi', region: 'Sindh' };
const lahore = { key: 'lahore', name: 'Lahore', region: 'Punjab' };
const clifton = { key: 'clifton', name: 'Clifton' };
const localElectric = { ...electricBranch, city: 'Karachi', name: 'Saddar Branch' };
const feedCard = { ...service, company, business, branchRating: { average: 4.5, count: 2 }, branchName: branch.name, city: branch.city, createdAt: '2026-12-14T11:00:00.000Z' };
const remoteCard = {
  ...feedCard,
  branchId: electricBranch.id,
  branchServiceId: id('e'),
  business: electricBusiness,
  businessId: electricBusiness.id,
  city: electricBranch.city,
  branchName: electricBranch.name,
  name: 'Circuit inspection',
};
const page = <T,>(items: T[], cursor: string | null = null) => ({
  items,
  page: { limit: 20, nextCursor: cursor, hasMore: !!cursor },
});
const originalMaps = publicConfig.mapsAvailable;
const reviewUrl = `/public/companies/${company.id}/reviews`;
const photo = {
  assetId: 'published-photo',
  resourceType: 'image',
  visibility: 'PUBLIC',
};
const feedback = {
  id: id('b'),
  text: 'The technician explained the repair options.',
  stars: 5,
  createdAt: '2026-12-14T11:00:00.000Z',
};

function response(config: AxiosRequestConfig) {
  switch (config.url) {
    case '/public/explore/cities':
      return { items: [karachi, lahore].filter(city => city.name.toLowerCase().includes(config.params.q.toLowerCase())), truncated: false };
    case '/public/explore/areas':
      return { items: config.params.cityKey === 'karachi' ? [clifton] : [], truncated: false };
    case '/public/explore/branches':
    case '/public/explore/feed/branches': {
      const { businessType, cursor, limit } = config.params;
      if (businessType === 'ELECTRICAL') return page([electricBranch]);
      const items = businessType === 'PLUMBING' ? [branch] : [branch, localElectric];
      return cursor ? page([nextBranch]) : page(items, limit === 20 ? 'branches_more' : null);
    }
    case '/public/explore/feed/services': {
      if (config.params.q === 'missing') return page([]);
      if (config.params.issue === 'leaks') return page([feedCard]);
      const { businessType, cursor } = config.params;
      if (businessType === 'ELECTRICAL') return page([remoteCard]);
      return cursor
        ? page([{ ...feedCard, ...cliftonService, branchName: nextBranch.name }])
        : page(
            [{ ...feedCard, image: photo }, ...(businessType === 'PLUMBING' ? [] : [remoteCard])],
            'services_more',
          );
    }
    case '/public/branch-directory': {
      const { mode, cursor, q, businessType } = config.params;
      if (mode === 'feed') {
        if (businessType) return page([businessType === 'ELECTRICAL' ? electricBranch : branch]);
        return cursor ? page([nextBranch]) : page([branch, electricBranch], 'feed_more');
      }
      if (mode === 'markers') {
        const item = cursor ? nextBranch : branch;
        return page([{
          id: item.id, name: item.name, city: item.city, location: item.location,
          companyId: item.company.id, companyName: item.company.name, businessType: item.business.type,
        }], q === 'karachi' && !cursor ? 'markers_more' : null);
      }
      if (q === 'karachi') return {
        ...page([cursor ? nextBranch : branch], cursor ? null : 'search_more'),
        match: 'city', city: 'Karachi',
      };
      return { ...page(q === 'garden branch' ? [branch] : []), match: 'text', city: null };
    }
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
    case '/media/published-photo/access':
      return {
        url: 'https://api.cloudinary.com/v1_1/test/image/download?expires_at=2099',
        expiresAt: '2099-12-15T11:00:00.000Z',
        mimeType: 'image/webp',
      };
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
    default:
      throw new ApiError('NOT_FOUND', 404);
  }
}

beforeEach(async () => {
  queryClient.clear();
  useSession.setState({ session: { state: 'active', role: 'CUSTOMER', accountId: customerId }, online: true });
  await preferences.saveExploreLocation(customerId, JSON.stringify({ city: karachi }));
  jest.mocked(authorized).mockImplementation(async(schema,req)=>{if(req.url==='/conversations')return schema.parse({...page([]),unreadMessages:0,unreadChats:0});throw new Error('Unexpected request')});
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
// Release cached company branches and their eviction timers after the last test.
afterAll(() => queryClient.clear());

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

test('branch hours use local time and carry overnight hours across Sunday midnight', () => {
  expect(branchHours(branch, new Date('2026-12-19T16:59:00Z'))?.open).toBe(false);
  expect(branchHours(branch, new Date('2026-12-19T17:00:00Z'))?.open).toBe(true);
  expect(branchHours(branch, new Date('2026-12-19T20:59:00Z'))).toEqual({
    open: true,
    label: 'Until 2:00 AM',
  });
  expect(branchHours(branch, new Date('2026-12-19T21:00:00Z'))?.open).toBe(false);
  expect(branchHours({ ...branch, timezone: 'Unknown' }, new Date())).toBeNull();
});

test('company profile keeps branch and About tabs without company review previews', async () => {
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  expect(await screen.findByRole('tab', { name: 'Branches (3)' })).toBeOnTheScreen();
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
  expect(screen.queryByRole('tab', { name: 'Reviews' })).toBeNull();
  for (const url of [reviewUrl]) {
    expect(sendMock).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ url }),
    );
  }
});

const branchField = 'City, company or branch name';
async function submitBranchSearch(term: string) {
  const field = await screen.findByLabelText(branchField);
  await act(async () => {
    fireEvent.changeText(field, term);
    fireEvent(field, 'submitEditing');
  });
}

test('pinned Explore controls appear on scroll and leave focus order at the top', async () => {
  const scrollY = new Animated.Value(0);
  const openLocation = jest.fn();
  const openSearch = jest.fn();
  await renderUI(
    <NavigationContainer>
      <Root.Navigator screenOptions={{ headerShown: false }}>
        <Root.Screen name="Session">
          {() => (
            <ExploreToolbar
              scrollY={scrollY}
              location={{ city: karachi }}
              openLocation={openLocation}
              openSearch={openSearch}
            />
          )}
        </Root.Screen>
      </Root.Navigator>
    </NavigationContainer>,
  );
  const search = 'Search services or companies';
  const location = 'Change location, Karachi, PK';
  expect(screen.queryByRole('button', { name: search })).toBeNull();
  expect(screen.queryByRole('button', { name: location })).toBeNull();
  expect(screen.getByRole('button', { name: 'Notifications' })).toBeEnabled();
  await act(async () => scrollY.setValue(180));
  await press(search);
  await press(location);
  expect(openSearch).toHaveBeenCalledTimes(1);
  expect(openLocation).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Notifications' })).toBeEnabled();
  await act(async () => scrollY.setValue(0));
  expect(screen.queryByRole('button', { name: search })).toBeNull();
  expect(screen.queryByRole('button', { name: location })).toBeNull();
});

test('opens a problem shortcut, refines real service results and preserves offer context', async () => {
  await openExplore();
  await press('Leaks');
  expect(await screen.findByText('4.5 (2)')).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url: '/public/explore/feed/services',
    params: expect.objectContaining({ issue: 'leaks', cityKey: 'karachi' }),
  }));
  const field = await screen.findByLabelText('Search services or companies');
  await act(async () => {
    fireEvent.changeText(field, ' Missing ');
    fireEvent(field, 'submitEditing');
  });
  expect(await screen.findByText('No matching services')).toBeOnTheScreen();
  await press('Clear service search');
  await press('View service: Leak inspection, Garden Branch');
  expect(await screen.findByText('Message company')).toBeOnTheScreen();
  expect(screen.getByText('Service details')).toBeOnTheScreen();
  expect(screen.getByText('Service 1 of 1')).toBeOnTheScreen();
  expect(screen.queryByText('More from Garden Branch')).toBeNull();
  await press('Go back');
  await press('Clear leaks filter');
  expect(await screen.findByText('Find services by name, company, branch or city.')).toBeOnTheScreen();
});

test('View service keeps Back available and blocks actions until the requested offer loads', async () => {
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === `/public/branches/${branch.id}/services/${service.serviceId}`)
      await pending;
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View service: Leak inspection, Garden Branch');
  expect(await screen.findByRole('progressbar', {
    name: 'Loading service details', busy: true,
  })).toBeOnTheScreen();
  expect(screen.getByText('Service details')).toBeOnTheScreen();
  expect(screen.queryByText('Loading service details')).toBeNull();
  expect(screen.getByRole('button', { name: 'Go back' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Service options' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Message company' })).toBeNull();
  await act(async () => finish());
  expect(await screen.findByText(service.description)).toBeOnTheScreen();
  expect(screen.queryByRole('progressbar', { name: 'Loading service details' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Service options' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Message company' })).toBeEnabled();
});

test('Back during loading cancels the detail request without reopening the viewer', async () => {
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  let signal: AbortSignal | undefined;
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === `/public/branches/${branch.id}/services/${service.serviceId}`) {
      signal = config.signal as AbortSignal;
      await pending;
    }
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View service: Leak inspection, Garden Branch');
  expect(await screen.findByLabelText('Loading service details')).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByText('Recommended for you')).toBeOnTheScreen();
  await waitFor(() => expect(signal?.aborted).toBe(true));
  await act(async () => finish());
  expect(screen.queryByText('Service details')).toBeNull();
});

test('a failed detail load offers retry and a removed service exits loading', async () => {
  let attempts = 0;
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === `/public/branches/${branch.id}/services/${service.serviceId}`)
      throw ++attempts === 1 ? new ApiError('NETWORK') : new ApiError('NOT_FOUND', 404);
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View service: Leak inspection, Garden Branch');
  expect(await screen.findByText('Could not load service details')).toBeOnTheScreen();
  await press('Try again');
  expect(await screen.findByText('This listing is unavailable')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Loading service details')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Message company' })).toBeNull();
});

test('the card photo opens the viewer and the provider row opens the selected branch profile', async () => {
  await openExplore();
  await press('Leak inspection, PKR 0, Plumbing');
  expect(await screen.findByText('Service details')).toBeOnTheScreen();
  expect(await screen.findByText('Message company')).toBeOnTheScreen();
  await press('Go back');
  await press('Open company profile: Harbor Services, Garden Branch');
  expect(await screen.findByText('Selected from Explore')).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByText('Recommended for you')).toBeOnTheScreen();
});

test('card Chat uses the tapped branch and its current price, without sending or opening the viewer', async () => {
  const url = `/public/branches/${nextBranch.id}/services/${service.serviceId}`;
  sendMock.mockImplementation(async (schema, config) =>
    schema.parse(config.url === url ? {
      ...cliftonService, effectivePrice: { amount: '1725.50', currencyCode: 'PKR' },
    } : response(config)),
  );
  jest.mocked(authorized).mockClear();
  await openExplore();
  await press('Load more');
  expect(await screen.findByText('PKR 1,500')).toBeOnTheScreen();
  expect(sendMock.mock.calls.some(([, config]) => config.url === url)).toBe(false);
  await press('Chat about Leak inspection, Clifton Branch');
  expect(await screen.findByText('Message Clifton Branch')).toBeOnTheScreen();
  expect(screen.getByText('PKR 1,725.50')).toBeOnTheScreen();
  expect(screen.getByLabelText('Your message')).toHaveDisplayValue('');
  expect(authorized).toHaveBeenCalledTimes(1);
  expect(authorized).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url: '/conversations', params: expect.objectContaining({ branchId: nextBranch.id }),
  }));
  await press('Go back');
  expect(await screen.findByText('Recommended for you')).toBeOnTheScreen();
  expect(screen.getByText('PKR 1,500')).toBeOnTheScreen();
});

test.each(['missing', 'replaced', 'wrong company'])('card Chat blocks a %s offering before opening private chat', async problem => {
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === `/public/branches/${branch.id}` && problem === 'wrong company')
      return schema.parse({ ...branch, company: { ...company, id: id('f') } });
    if (config.url === `/public/branches/${branch.id}/services/${service.serviceId}`) {
      if (problem === 'missing') throw new ApiError('NOT_FOUND', 404);
      if (problem === 'replaced') return schema.parse({ ...service, branchServiceId: id('e') });
    }
    return schema.parse(response(config));
  });
  jest.mocked(authorized).mockClear();
  await openExplore();
  await press('Chat about Leak inspection, Garden Branch');
  expect(await screen.findByText('Service unavailable')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Your message')).toBeNull();
  expect(authorized).not.toHaveBeenCalled();
  await press('Go back');
  expect(await screen.findByText('Recommended for you')).toBeOnTheScreen();
});

test('search card Chat handles offline state and retry and returns to the filtered results', async () => {
  let fail = true;
  sendMock.mockImplementation(async (schema, config) => {
    if (fail && config.url === `/public/branches/${branch.id}`) {
      fail = false;
      throw new ApiError('NETWORK');
    }
    return schema.parse(response(config));
  });
  await openExplore();
  await press('Leaks');
  const name = 'Chat about Leak inspection, Garden Branch';
  expect(await screen.findByRole('button', { name })).toBeEnabled();
  await act(async () => useSession.setState({ online: false }));
  expect(screen.getByRole('button', { name })).toBeDisabled();
  await act(async () => useSession.setState({ online: true }));
  await press(name);
  expect(await screen.findByText('Could not open chat')).toBeOnTheScreen();
  await press('Try again');
  expect(await screen.findByText('Message Garden Branch')).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByRole('button', { name })).toBeEnabled();
  expect(screen.getByLabelText('Search services or companies')).toBeOnTheScreen();
});

test('Explore opens a result outside the first branch page and only suggests its own branch', async () => {
  const sibling = {
    ...service, serviceId: id('c'), branchServiceId: id('d'), name: 'Tap repair',
  };
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === `/public/branches/${branch.id}/services`)
      return schema.parse(page([sibling, { ...cliftonService, name: 'Other branch repair' }]));
    if (config.url === `/public/branches/${branch.id}/services/${sibling.serviceId}`)
      return schema.parse(sibling);
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View service: Leak inspection, Garden Branch');
  expect(await screen.findByText('Service 1 of 2')).toBeOnTheScreen();
  expect(screen.getByText(service.description)).toBeOnTheScreen();
  expect(screen.queryByText('Other branch repair')).toBeNull();
  expect(screen.getByRole('button', { name: 'View service Tap repair, PKR 0.00' })).toBeOnTheScreen();
  await press('Next service');
  const { width, height } = Dimensions.get('window');
  const pager = screen.getByTestId('branch-service-pager');
  const nativeEvent = {
    contentOffset: { x: width, y: 0 },
    layoutMeasurement: { width, height },
    contentSize: { width: 2 * width, height },
  };
  await act(async () => {
    fireEvent(pager, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height } } });
    fireEvent(pager, 'contentSizeChange', width * 2, height);
    fireEvent.scroll(pager, { nativeEvent });
    fireEvent(pager, 'momentumScrollEnd', { nativeEvent });
  });
  expect(await screen.findByText('Service 2 of 2')).toBeOnTheScreen();
  expect(await screen.findByRole('button', { name: 'View service Leak inspection, PKR 0.00' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'View service Tap repair, PKR 0.00' })).toBeNull();
});

test('related offers and All services select the right service for the next inquiry', async () => {
  const otherService: PublicService = {
    ...service,
    serviceId: id('c'),
    branchServiceId: id('d'),
    name: 'Tap repair',
    effectivePrice: { amount: '1800.00', currencyCode: 'PKR' },
  };
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === `/public/branches/${branch.id}/services`)
      return schema.parse(page([service, otherService]));
    if (config.url === `/public/branches/${branch.id}/services/${otherService.serviceId}`)
      return schema.parse(otherService);
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View service: Leak inspection, Garden Branch');
  expect(await screen.findByText('More from Garden Branch')).toBeOnTheScreen();
  expect(await screen.findByRole('button', { name: 'View service Tap repair, PKR 1,800.00' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'View service Leak inspection, PKR 0.00' })).toBeNull();
  await press('View service Tap repair, PKR 1,800.00');
  expect(await screen.findByText('Tap repair')).toBeOnTheScreen();
  await press('Go back');
  await press('All services');
  expect(await screen.findByLabelText('Search services')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'View service Leak inspection', selected: true })).toBeOnTheScreen();
  await press('View service Tap repair');
  expect(await screen.findByText('Service 2 of 2')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Search services')).toBeNull();
  expect(screen.getByRole('button', { name: 'Next service' })).toBeDisabled();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Message company' })).toBeEnabled());
  await press('Previous service');
  // Repeated taps during movement must not open the previous service's chat.
  await press('Previous service');
  await press('Message company');
  expect(screen.queryByText('Message Garden Branch')).toBeNull();
  expect(screen.getByText('Service 2 of 2')).toBeOnTheScreen();
  await act(async () => fireEvent(screen.getByTestId('branch-service-pager'), 'momentumScrollEnd', {
    nativeEvent: { contentOffset: { x: 0, y: 0 } },
  }));
  expect(await screen.findByText('Service 1 of 2')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Previous service' })).toBeDisabled();
  await act(async () => fireEvent(screen.getByTestId('branch-service-pager'), 'scrollBeginDrag', {
    nativeEvent: { contentOffset: { x: 0, y: 0 } },
  }));
  await act(async () => fireEvent(screen.getByTestId('branch-service-pager'), 'momentumScrollEnd', {
    nativeEvent: { contentOffset: { x: Dimensions.get('window').width, y: 0 } },
  }));
  expect(await screen.findByText('Service 2 of 2')).toBeOnTheScreen();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Message company' })).toBeEnabled());
  await press('Message company');
  expect(await screen.findByText('Message Garden Branch')).toBeOnTheScreen();
  expect(screen.getByText('PKR 1,800.00')).toBeOnTheScreen();
});

test('reduced motion switches immediately and keeps the loaded photo when its download link expires', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const second: PublicService = {
    ...service,
    image: { ...photo, resourceType: 'image', visibility: 'PUBLIC' },
    serviceId: id('c'),
    branchServiceId: id('d'),
    name: 'Tap repair',
  };
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === `/public/branches/${branch.id}/services`)
      return schema.parse(page([service, second]));
    if (config.url === `/public/branches/${branch.id}/services/${second.serviceId}`)
      return schema.parse(second);
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await press('View services');
  expect(await screen.findByText('Service 1 of 2')).toBeOnTheScreen();
  expect(screen.getByText('More from Garden Branch')).toBeOnTheScreen();
  await press('Next service');
  expect(await screen.findByText('Service 2 of 2')).toBeOnTheScreen();
  expect(await screen.findByLabelText('Tap repair photo')).toBeOnTheScreen();
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2100-01-01T00:00:00Z'));
  await press('Previous service');
  await press('Next service');
  expect(screen.getByLabelText('Tap repair photo')).toBeOnTheScreen();
});

test.each([
  { width: 390, fontScale: 1 },
  { width: 320, fontScale: 1.6 },
])('long Explore names keep full action labels and offer identity at $width dp', async ({ width, fontScale }) => {
  jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({
    width, height: 720, scale: 2, fontScale,
  });
  const provider = { ...company, name: 'Demo Copperleaf Plumbing and Property Services' };
  const area = 'North Karachi Industrial Area Extension Block 14';
  const title = 'Underground water supply leakage inspection and pressure testing';
  const listing = { ...feedCard, name: title, company: provider, branchName: area };
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === '/public/explore/branches')
      return schema.parse(page([{ ...branch, company: provider, name: area }, localElectric]));
    if (config.url === '/public/explore/feed/services')
      return schema.parse(page([listing]));
    if (config.url === `/public/branches/${branch.id}`)
      return schema.parse({ ...branch, company: provider, name: area });
    if (config.url === `/public/companies/${company.id}`)
      return schema.parse({ ...response(config), name: provider.name });
    return schema.parse(response(config));
  });
  await openExplore();
  const names = await screen.findAllByText(provider.name);
  expect(names).toHaveLength(2);
  for (const text of names) {
    expect(text).toHaveProp('numberOfLines', 1);
    expect(text).toHaveProp('ellipsizeMode', 'tail');
  }
  expect(screen.getAllByText(area).map(text => text.props.numberOfLines)).toEqual([2, 1]);
  expect(screen.getByText(title)).toHaveProp('numberOfLines', 2);
  expect(screen.getByRole('button', { name: `View company ${provider.name}, ${area}` })).toBeEnabled();
  expect(screen.getByRole('button', { name: `Open company profile: ${provider.name}, ${area}` })).toBeEnabled();
  expect(screen.getByText('4.5 (2)')).toBeOnTheScreen();
  await press(`View service: ${title}, ${area}`);
  expect(await screen.findByText('Message company')).toBeOnTheScreen();
  const detailName = screen.getByText(provider.name);
  expect(detailName).toHaveProp('numberOfLines', 1);
  expect(detailName).toHaveProp('ellipsizeMode', 'tail');
  await press(`Open company profile: ${provider.name}, ${area}`);
  expect(await screen.findByText('Selected from Explore')).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByText('Message company')).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url: `/public/branches/${listing.branchId}/services/${listing.serviceId}`,
  }));
});

test('pages local branches and nationwide offers, filters category and reshuffles on refresh', async () => {
  await openExplore();
  expect(await screen.findByText('Local branches')).toBeOnTheScreen();
  expect(await screen.findByText(localElectric.name)).toBeOnTheScreen();
  expect(await screen.findByRole('button', { name: 'View service: Leak inspection, Garden Branch' })).toBeOnTheScreen();
  expect(await screen.findByLabelText('Leak inspection')).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url: '/media/published-photo/access',
  }));
  await press('See all branches');
  expect(await screen.findByText('Karachi')).toBeOnTheScreen();
  await press('Load more');
  expect(await screen.findByText(nextBranch.name)).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url: '/public/explore/branches', params: expect.objectContaining({ cityKey: 'karachi', cursor: 'branches_more' }),
  }));
  await press('Go back');
  await press('Filter by service type');
  await choose('Electrical');
  await waitFor(() => expect(screen.queryByText(branch.name)).toBeNull());
  expect(await screen.findByRole('button', { name: 'View service: Circuit inspection, Islamabad Branch' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'View service: Leak inspection, Garden Branch' })).toBeNull();
  await choose('All');
  await press('Load more');
  expect(await screen.findByRole('button', { name: 'View service: Leak inspection, Clifton Branch' })).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url: '/public/explore/feed/services', params: expect.objectContaining({ cityKey: 'karachi', cursor: 'services_more' }),
  }));
  const original = sendMock.mock.calls
    .map(([, config]) => config)
    .find(config => config.url === '/public/explore/feed/services' && config.params.cursor === 'services_more');
  const list = screen.UNSAFE_getByType(FlatList);
  await act(async () => fireEvent(list, 'refresh'));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'View service: Leak inspection, Clifton Branch' })).toBeNull());
  expect(await screen.findByRole('button', { name: 'View service: Leak inspection, Garden Branch' })).toBeOnTheScreen();
  const refreshed = sendMock.mock.calls
    .map(([, config]) => config)
    .filter(config => config.url === '/public/explore/feed/services')
    .at(-1);
  expect(refreshed?.params.seed).not.toBe(original?.params.seed);
  expect(refreshed?.params.cursor).toBeNull();
});

test('browses before choosing a location, remembers a ranking preference and opens the exact offer', async () => {
  await preferences.saveExploreLocation(customerId, 'null');
  await openExplore();
  expect(await screen.findByText('Services across Pakistan')).toBeOnTheScreen();
  expect(await screen.findByRole('button', { name: 'View service: Circuit inspection, Islamabad Branch' })).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url: '/public/explore/feed/services', params: expect.objectContaining({ cityKey: undefined, seed: expect.any(String) }),
  }));
  await press('Choose city');
  await choose('Karachi, Sindh');
  await press('Service area, All areas');
  await choose('Clifton');
  await press('Apply location');
  expect(await screen.findByText('Karachi · Clifton')).toBeOnTheScreen();
  expect(await screen.findByRole('button', { name: 'View service: Circuit inspection, Islamabad Branch' })).toBeOnTheScreen();
  expect(JSON.parse((await preferences.exploreLocation(customerId))!)).toEqual({ city: karachi, area: clifton });
  expect(sendMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url: '/public/explore/feed/services', params: expect.objectContaining({ cityKey: 'karachi', areaKey: 'clifton' }),
  }));
  await press('View service: Leak inspection, Garden Branch');
  expect(await screen.findByText('Serves Clifton')).toBeOnTheScreen();
  await press('Message company');
  expect(await screen.findByText('Message Garden Branch')).toBeOnTheScreen();
  expect(screen.getByText('PKR 0.00')).toBeOnTheScreen();
  expect(screen.getByLabelText('Your message')).toBeOnTheScreen();
  await press('Go back');
  await press('Go back');
  await press('Change location, Karachi · Clifton');
  const citySearch = await screen.findByLabelText('Search city');
  await act(async () => {
    fireEvent.changeText(citySearch, 'lah');
    fireEvent(citySearch, 'submitEditing');
  });
  expect(screen.getByRole('button', { name: 'Apply location' })).toBeDisabled();
  await choose('Lahore, Punjab');
  await press('Apply location');
  expect(await screen.findByText('Lahore, PK')).toBeOnTheScreen();
  expect(await screen.findByRole('button', { name: 'View service: Leak inspection, Garden Branch' })).toBeOnTheScreen();
  expect(JSON.parse((await preferences.exploreLocation(customerId))!)).toEqual({ city: lahore });
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  await act(async () => useSession.setState({
    session: { state: 'active', role: 'CUSTOMER', accountId: id('b') },
  }));
  expect(await screen.findByText('Services across Pakistan')).toBeOnTheScreen();
  expect(screen.queryByText('Lahore, PK')).toBeNull();
});

test('normalizes one query, pages results and restores search after viewing a company', async () => {
  await openExplore();
  await press('Search services or companies');
  await tab('Branches & map');
  await submitBranchSearch(' KARACHI ');
  expect(await screen.findByText('Branches in Karachi')).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url: '/public/branch-directory', params: { mode: 'search', q: 'karachi' },
  }));
  await press('Load more');
  expect(await screen.findByText('2 branches')).toBeOnTheScreen();
  expect(sendMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url: '/public/branch-directory',
    params: { mode: 'search', q: 'karachi', match: 'city', cursor: 'search_more' },
  }));
  await press('View company Harbor Services, Clifton Branch');
  expect(await screen.findByText('Selected from Explore')).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByText('2 branches')).toBeOnTheScreen();
  expect(screen.getByLabelText(branchField)).toHaveDisplayValue(' KARACHI ');
  await press('Clear branch search');
  expect(screen.queryByText('Branches in Karachi')).toBeNull();
  expect(screen.getByLabelText(branchField)).toHaveDisplayValue('');
});

test('opens the company directly, preserves the entry branch, and keeps service and inquiry context on Back', async () => {
  await openExplore();
  await press('Search services or companies');
  await tab('Branches & map');
  await submitBranchSearch('Garden Branch');
  await press('View company Harbor Services, Garden Branch');
  expect(await screen.findByText('Selected from Explore')).toBeOnTheScreen();
  expect(screen.getByText('3 branches across 2 cities')).toBeOnTheScreen();
  expect(screen.getByText('19 employees')).toBeOnTheScreen();
  await press('View services');
  expect(await screen.findByText('PKR 0')).toBeOnTheScreen();
  expect(screen.queryByText('Available services')).toBeNull();
  expect(screen.getByText('Service 1 of 1')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'View company Harbor Services, Garden Branch' })).toBeOnTheScreen();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Message company' })).toBeEnabled());
  await press('Message company');
  expect(await screen.findByText('Message Garden Branch')).toBeOnTheScreen();
  expect(screen.getByLabelText('Your message')).toBeOnTheScreen();
  await press('Go back');
  await press('Service options');
  await press('View branch details');
  expect(await screen.findByText('Branch details')).toBeOnTheScreen();
  expect(screen.queryByText('Available services')).toBeNull();
  expect(screen.queryByText('Call branch')).toBeNull();
  await press('Full week');
  expect((await screen.findAllByText('10:00 PM – 2:00 AM (next day)')).length).toBeGreaterThan(0);
  expect(screen.getByText('Garden, Clifton')).toBeOnTheScreen();
  await press('Close');
  expect(await screen.findByText('Service 1 of 1')).toBeOnTheScreen();
  await press('Go back');
  await tab('About');
  await press('Pipe maintenance · Plumbing');
  expect(
    await screen.findByRole('button', { name: 'View Pipe maintenance products' }),
  ).toBeOnTheScreen();
  await press(/^View services at Garden Branch,/);
  expect(await screen.findByText('Service 1 of 1')).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByRole('button', { name: 'View Pipe maintenance products' })).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByText('19 employees')).toBeOnTheScreen();
  await press('Message company');
  expect(await screen.findByText('Choose a branch')).toBeOnTheScreen();
  await press('Select branch Garden Branch');
  expect(await screen.findByText('Choose a service')).toBeOnTheScreen();
  await press('Select service Leak inspection');
  expect(await screen.findByText('Message Garden Branch')).toBeOnTheScreen();
  expect(screen.getByText('Asking about')).toBeOnTheScreen();
  expect(screen.getByText('PKR 0.00')).toBeOnTheScreen();
});

test('company OSM map needs no Google key and shares branch selection with the list', async () => {
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await choose('Electrical, 1 branch');
  expect(await screen.findByText('Islamabad Branch')).toBeOnTheScreen();
  await choose('All, 3 branches');
  expect(screen.queryByRole('radio', { name: 'Map' })).toBeNull();
  expect(screen.queryByRole('radio', { name: 'List' })).toBeNull();
  expect(await screen.findByRole('button', { name: 'Select Clifton Branch' })).toBeOnTheScreen();
  const map = await screen.findByTestId('company-osm-map');
  expect(screen.getByTestId('company-osm-camera').props.initialViewState.bounds)
    .toEqual([67.01, 24.82, 73.01, 33.69]);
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
  expect(screen.getAllByTestId('company-osm-marker')).toHaveLength(2);
  await press('Show 2 nearby branches');
  expect(screen.getByText('Nearby locations')).toBeOnTheScreen();
  await act(async () => fireEvent.press(screen.getByLabelText('Clifton Branch')));
  expect(screen.getByTestId('company-osm-map')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Select Garden Branch' })).toBeOnTheScreen();
  expect(await screen.findByText('Clifton Branch')).toBeOnTheScreen();
  await press('View services');
  expect(await screen.findByText('PKR 1,500')).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByText('Clifton Branch')).toBeOnTheScreen();
  await press('Go back');
  expect(
    await screen.findByRole('button', {
      name: 'View company Harbor Services, Garden Branch',
    }),
  ).toBeOnTheScreen();
});

test('an empty branch keeps branch details and its map accessible without a service', async () => {
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await choose('Electrical, 1 branch');
  await press('View services');
  expect(await screen.findByText('No available services')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Message company' })).toBeNull();
  await press('View branch details');
  await press('View on map');
  expect(await screen.findByTestId('company-osm-map')).toBeOnTheScreen();
  expect(screen.getByTestId('company-osm-camera').props.initialViewState).toEqual({
    center: [electricBranch.location.longitude, electricBranch.location.latitude],
    zoom: 14,
  });
  await press('Go back');
  expect(await screen.findByText('No available services')).toBeOnTheScreen();
});

test('Explore opens the highlighted branch and service search recovers from no matches', async () => {
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await press('View services');
  await press('Service options');
  await press('All services');
  const search = await screen.findByLabelText('Search services');
  await act(async () => {
    fireEvent.changeText(search, 'unavailable');
    fireEvent(search, 'submitEditing');
  });
  expect(await screen.findByText('No matching services')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'View service Leak inspection' })).toBeNull();
  await press('Clear search');
  await press('View service Leak inspection');
  expect(await screen.findByText('PKR 0')).toBeOnTheScreen();
});

test('All services opens a later search hit without paging through the branch or adding a screen', async () => {
  const result = {
    ...service, serviceId: id('b'), branchServiceId: id('c'), name: 'Pipe refit',
    effectivePrice: { amount: '1475.50', currencyCode: 'PKR' },
  };
  const url = `/public/branches/${branch.id}/services`;
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === url) {
      if (config.params.search === 'refit' || config.params.cursor) return schema.parse(page([result]));
      return schema.parse(page([
        service,
        { ...service, serviceId: id('a'), branchServiceId: id('d'), name: 'Valve repair' },
        { ...service, serviceId: id('e'), branchServiceId: id('f'), name: 'Drain cleaning' },
      ], 'next_services'));
    }
    if (config.url === `${url}/${result.serviceId}`) return schema.parse(result);
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await press('View services');
  await press('All services');
  const search = await screen.findByLabelText('Search services');
  await act(async () => {
    fireEvent.changeText(search, ' Refit ');
    fireEvent(search, 'submitEditing');
  });
  await press('View service Pipe refit');
  expect(await screen.findByText('PKR 1,475.50')).toBeOnTheScreen();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Message company' })).toBeEnabled());
  expect(sendMock).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ url: `${url}/${result.serviceId}` }));
  expect(sendMock).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    url, params: expect.objectContaining({ cursor: 'next_services' }),
  }));
  await press('Go back');
  expect(await screen.findByRole('button', { name: 'View services' })).toBeOnTheScreen();
});

test('branch viewer rejects a changed offering and retains the selection on return from the map', async () => {
  sendMock.mockImplementation(async (schema, config) => {
    if (config.url === `/public/branches/${branch.id}/services/${service.serviceId}`)
      return schema.parse(cliftonService);
    return schema.parse(response(config));
  });
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  await press('View services');
  await press('Service options');
  await press('All services');
  const search = await screen.findByLabelText('Search services');
  await act(async () => {
    fireEvent.changeText(search, 'Leak');
    fireEvent(search, 'submitEditing');
  });
  await press('View service Leak inspection');
  expect(await screen.findByText('Service unavailable')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Message company' })).toBeDisabled();
  await press('Service options');
  await press('View branch details');
  await press('View on map');
  expect(await screen.findByTestId('company-osm-map')).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByText('Service unavailable')).toBeOnTheScreen();
  expect(screen.queryByText('Branch details')).toBeNull();
});

test('company map offers retry and the list if tiles cannot load', async () => {
  await openExplore();
  await press('View company Harbor Services, Garden Branch');
  const map = await screen.findByTestId('company-osm-map');
  await act(async () => fireEvent(map, 'didFailLoadingMap'));
  expect(screen.getByText('Map unavailable. Choose a branch below.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'View services' })).toBeOnTheScreen();
  await press('Retry map');
  const retriedMap = await screen.findByTestId('company-osm-map');
  await act(async () => fireEvent(retriedMap, 'didFailLoadingMap'));
  await press('Select Clifton Branch');
  await press('View services');
  expect(await screen.findByText('PKR 1,500')).toBeOnTheScreen();
});

test('keeps the real result list accessible and can retry a tile failure', async () => {
  await openExplore();
  await press('Search services or companies');
  await tab('Branches & map');
  await submitBranchSearch('Karachi');
  const map = await screen.findByTestId('directory-osm-map');
  await act(async () => fireEvent(map, 'didFailLoadingMap'));
  expect(await screen.findByText('Map unavailable')).toBeOnTheScreen();
  expect(await screen.findByRole('button', {
    name: 'View company Harbor Services, Garden Branch',
  })).toBeOnTheScreen();
  await press('Retry map');
  expect(await screen.findByTestId('directory-osm-map')).toBeOnTheScreen();
});

test('maps every saved pin independently of card pages, selects off-page pins and never asks for GPS', async () => {
  const permission = jest.spyOn(PermissionsAndroid, 'request');
  await openExplore();
  await press('Search services or companies');
  await tab('Branches & map');
  const map = await screen.findByTestId('directory-osm-map');
  await act(async () => fireEvent(map, 'didFinishRenderingMapFully'));
  await submitBranchSearch('Karachi');
  expect(await screen.findByText('1 shown')).toBeOnTheScreen();
  const markerSource = () => screen.getByTestId('directory-branches');
  await waitFor(() => expect(markerSource().props.data.features.map(
    (marker: { geometry: { coordinates: number[] } }) => marker.geometry.coordinates,
  )).toEqual([
    [branch.location.longitude, branch.location.latitude],
    [nextBranch.location.longitude, nextBranch.location.latitude],
  ]));
  expect(screen.queryByRole('button', { name: 'View company Harbor Services, Clifton Branch' })).toBeNull();
  expect(permission).not.toHaveBeenCalled();
  expect(Geolocation.getCurrentPosition).not.toHaveBeenCalled();
  const { mockCompanyCamera } = jest.requireMock('@maplibre/maplibre-react-native');
  mockCompanyCamera.jumpTo.mockClear();
  const viewport = { center: [67.02, 24.85], zoom: 13 };
  await act(async () => fireEvent(map, 'regionDidChange', { nativeEvent: viewport }));
  await act(async () => fireEvent.press(markerSource(), {
    stopPropagation: jest.fn(),
    nativeEvent: { features: [{ properties: { branchId: nextBranch.id } }] },
  }));
  expect(await screen.findByText('Clifton Branch')).toBeOnTheScreen();
  await press('View company');
  expect(await screen.findByText('Selected from Explore')).toBeOnTheScreen();
  await press('Go back');
  expect(await screen.findByRole('button', { name: 'View company' })).toBeOnTheScreen();
  expect(mockCompanyCamera.jumpTo).toHaveBeenCalledWith(viewport);
  await press('Show Garden Branch on map');
  await waitFor(() => expect(screen.queryByText('Clifton Branch')).toBeNull());
  await press('Clear branch search');
  await waitFor(() => expect(markerSource().props.data.features).toEqual([]));
});

test('retries a partial marker load without refetching or hiding the card list', async () => {
  let failMarkerPage = true;
  sendMock.mockImplementation(async (schema, config) => {
    if (failMarkerPage && config.params?.mode === 'markers' && config.params.cursor) {
      throw new ApiError('NETWORK');
    }
    return schema.parse(response(config));
  });
  await openExplore();
  await press('Search services or companies');
  await tab('Branches & map');
  const map = await screen.findByTestId('directory-osm-map');
  await act(async () => fireEvent(map, 'didFinishRenderingMapFully'));
  await submitBranchSearch('Karachi');
  expect(await screen.findByText('Some branch locations could not load.')).toBeOnTheScreen();
  expect(screen.getByText('1 shown')).toBeOnTheScreen();
  expect(screen.getByTestId('directory-branches').props.data.features).toHaveLength(1);
  failMarkerPage = false;
  await press('Retry locations');
  await waitFor(() => expect(screen.getByTestId('directory-branches').props.data.features).toHaveLength(2));
  expect(screen.getByText('1 shown')).toBeOnTheScreen();
  expect(sendMock.mock.calls.filter(([, config]) => config.params?.mode === 'search')).toHaveLength(1);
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
    if (config.params?.mode === 'search') throw new ApiError('NETWORK');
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
  await press('Search services or companies');
  await tab('Branches & map');
  await submitBranchSearch('nothing');
  expect(await screen.findByText('Could not load branches')).toBeOnTheScreen();
  sendMock.mockImplementation(async (schema, config) =>
    schema.parse(response(config)),
  );
  await press('Try again');
  await waitFor(() =>
    expect(screen.getByText('No branches found')).toBeOnTheScreen(),
  );
});
