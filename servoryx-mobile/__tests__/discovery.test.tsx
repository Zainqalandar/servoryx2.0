import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Animated, FlatList, PermissionsAndroid } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { AxiosRequestConfig } from 'axios';
import { renderUI } from './support/render';
import { ExploreNavigator } from '../src/features/discovery/ExploreNavigator';
import { ExploreToolbar } from '../src/features/discovery/ExploreHeader';
import { BranchMap } from '../src/features/discovery/BranchMap';
import { publicConfig } from '../src/config/publicConfig';
import { ApiError, send } from '../src/services/http';
import { queryClient } from '../src/services/queryClient';
import { useSession,authorized } from '../src/services/session';
import { preferences } from '../src/services/storage';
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
jest.mock('../src/services/session', () => ({
  ...jest.requireActual('../src/services/session'),
  authorized:jest.fn(),
  restoreSession: jest.fn().mockResolvedValue(undefined),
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
  await press('Go back');
  await press('Clear leaks filter');
  expect(await screen.findByText('Find services by name, company, branch or city.')).toBeOnTheScreen();
});

test('service details shows other branch offers and View all opens the branch service chooser', async () => {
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
  await press('View all services at Garden Branch');
  expect(await screen.findByText('Choose a service')).toBeOnTheScreen();
  expect(screen.getByText('Selected branch')).toBeOnTheScreen();
  expect(await screen.findByRole('button', { name: 'View service Tap repair' })).toBeOnTheScreen();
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
  expect(await screen.findByText('Selected branch')).toBeOnTheScreen();
  await press('View service Leak inspection');
  expect(await screen.findByText('PKR 0.00')).toBeOnTheScreen();
  expect(screen.getByText('Garden Branch · Harbor Services')).toBeOnTheScreen();
  await press('Message company');
  expect(await screen.findByText('Message Garden Branch')).toBeOnTheScreen();
  expect(screen.getByLabelText('Your message')).toBeOnTheScreen();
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
