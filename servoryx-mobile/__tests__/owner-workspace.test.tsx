import {
  hoursToday,
  localWeekday,
} from '../src/features/owner/BranchWorkingHours';
import React from 'react';
import { Alert } from 'react-native';
import {
  NavigationContainer,
  type InitialState,
} from '@react-navigation/native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { AxiosRequestConfig } from 'axios';
import { renderUI } from './support/render';
import { OwnerNavigator } from '../src/features/owner/OwnerNavigator';
import { ApiError } from '../src/services/http';
import { authorized, useSession } from '../src/services/session';
import { queryClient } from '../src/services/queryClient';
import { branchForm, decimalAmount } from '../src/features/owner/forms';
import { discoveryApi } from '../src/features/discovery/discoveryApi';
import type {
  Company,
  Offering,
  RevisionDetail,
} from '../src/features/owner/contracts';

jest.mock('../src/services/session', () => ({
  ...jest.requireActual('../src/services/session'),
  authorized: jest.fn(),
  restoreSession: jest.fn().mockResolvedValue(undefined),
}));

const transport = jest.mocked(authorized);
const id = (digit: string) => digit.repeat(24);
const utc = '2026-12-12T10:00:00.000Z';
const company: Company = {
  id: id('1'),
  name: 'Fixture Company',
  description: 'Pipe repairs and maintenance.',
  contactEmail: 'office@example.test',
  contactPhone: '+92211234567',
  address: 'Garden Road',
  employeeCount: 0,
  active: true,
  logo: null,
  cover: null,
  discoverable: true,
  verificationStatus: 'VERIFIED',
  updatedAt: utc,
};
const document = {
  assetId: 'previous-document',
  resourceType: 'raw',
  visibility: 'RESTRICTED',
} as const;
const revision = {
  id: id('6'),
  companyId: company.id,
  companyName: company.name,
  revision: 1,
  status: 'CORRECTION_REQUIRED',
  submittedAt: utc,
  documentCount: 1,
  previousSubmissionId: null,
  documents: [document],
  profile: company,
  reviewedAt: utc,
  decisionNote: 'Supply an updated registration document.',
} satisfies RevisionDetail;
const business = {
  id: id('2'),
  companyId: company.id,
  name: 'Fixture Plumbing',
  description: 'Pipe repair',
  type: 'PLUMBING',
  active: true,
  createdAt: utc,
  updatedAt: utc,
};
const branch = {
  id: id('3'),
  businessId: business.id,
  name: 'Garden branch',
  address: 'Garden Road',
  contactPhone: company.contactPhone,
  countryCode: 'PK',
  city: 'Karachi',
  serviceAreas: ['Garden'],
  location: { latitude: 24.86, longitude: 67.01 },
  timezone: 'Asia/Karachi',
  priceCurrencyCode: 'PKR',
  active: true,
  createdAt: utc,
  updatedAt: utc,
  workingHours: Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    intervals: [],
  })),
};
const basePrice = { currencyCode: 'PKR', amount: '10.00' } as const;
const overridePrice = { currencyCode: 'PKR', amount: '0.00' } as const;
const service = {
  id: id('4'),
  businessId: business.id,
  name: 'Leak inspection',
  description: 'Inspect pipes.',
  basePrice,
  categoryId: null,
  image: {
    assetId: 'fixture-image',
    resourceType: 'image',
    visibility: 'PUBLIC',
  },
  active: true,
  createdAt: utc,
  updatedAt: utc,
};
const link: Offering = {
  id: id('5'),
  branchId: branch.id,
  serviceId: service.id,
  serviceName: service.name,
  enabled: true,
  available: true,
  priceCurrencyCode: 'PKR',
  basePrice,
  overridePrice,
  effectivePrice: overridePrice,
  priceSource: 'OVERRIDE',
  createdAt: utc,
  updatedAt: utc,
};
const companyPath = '/owner/company';
const revisionsPath = companyPath + '/verification-submissions';
const businessesPath = '/owner/businesses';
const businessPath = businessesPath + '/' + business.id;
const branchPath = businessPath + '/branches/' + branch.id;
const servicePath = businessPath + '/services/' + service.id;
const linkPath = branchPath + '/services/' + service.id;
const page = (items: unknown[]) => ({
  items,
  page: { limit: 20, nextCursor: null, hasMore: false },
});

function mockApi(response: (config: AxiosRequestConfig) => unknown) {
  transport.mockImplementation(async (schema, config) =>
    schema.parse(await response(config)),
  );
}

const root = { name: 'OwnerHome' };
function open(...routes: InitialState['routes']) {
  return renderUI(
    <NavigationContainer
      initialState={{ index: routes.length, routes: [root, ...routes] }}
    >
      <OwnerNavigator />
    </NavigationContainer>,
  );
}
async function press(label: string) {
  const target = await screen.findByRole('button', { name: label });
  await act(async () => fireEvent.press(target));
}

async function tab(name: string) {
  const control = await screen.findByRole('tab', { name });
  await act(async () => fireEvent.press(control));
}
beforeEach(() => {
  queryClient.clear();
  transport.mockReset();
  useSession.setState({
    session: { state: 'active', role: 'OWNER', accountId: 'owner-test' },
    online: true,
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  queryClient.clear();
  useSession.setState({ session: { state: 'guest' }, online: true });
});

test('warns before deleting a business and returns to its inactive workspace after a successful retry', async () => {
  const warning = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let active = true;
  let attempts = 0;
  mockApi(config => {
    if (config.url === companyPath) return company;
    if (config.url === businessesPath) return page([{ ...business, active }]);
    if (config.url === businessPath && config.method === 'DELETE') {
      attempts += 1;
      if (attempts === 1) throw new ApiError('INTERNAL_ERROR', 500);
      active = false;
      return undefined;
    }
    if (config.url === businessPath) return { ...business, active };
    if (config.url === businessPath + '/branches') return page([]);
    throw new ApiError('NOT_FOUND', 404);
  });

  await open({ name: 'Business', params: { businessId: business.id } });
  await press('Edit business profile');
  await press('Delete business');
  const [title, message, buttons] = warning.mock.calls[0]!;
  expect(title).toBe('Delete business?');
  expect(message).toContain(business.name);
  expect(buttons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ text: 'Cancel', style: 'cancel' }),
    ]),
  );
  expect(attempts).toBe(0);

  await act(async () =>
    buttons?.find(button => button.style === 'destructive')?.onPress?.(),
  );
  expect(
    await screen.findByText('Could not delete this business. Try again.'),
  ).toBeOnTheScreen();
  await press('Delete business');
  const retryButtons = warning.mock.calls[1]?.[2];
  await act(async () =>
    retryButtons?.find(button => button.style === 'destructive')?.onPress?.(),
  );
  expect(await screen.findByText('Inactive business')).toBeOnTheScreen();
  expect(attempts).toBe(2);
  expect(screen.queryByText('Edit business profile')).toBeNull();
});

test('validates draft fields, preserves entered values on failure and gates repeat submits', async () => {
  let finish: ((error: unknown) => void) | undefined;
  let attempt = 0;
  mockApi(config => {
    if (config.url === companyPath && config.method === 'POST') {
      attempt++;
      if (attempt === 1)
        return new Promise((_resolve, reject) => {
          finish = reject;
        });
      return {
        ...company,
        ...config.data,
        verificationStatus: 'DRAFT',
        discoverable: false,
      };
    }
    if (config.url === companyPath) throw new ApiError('NOT_FOUND', 404);
    return page([]);
  });
  await open({ name: 'CompanyEdit' });
  await press('Create draft');
  expect(await screen.findByText('Company name: Required.')).toBeOnTheScreen();
  expect(attempt).toBe(0);
  for (const [label, value] of Object.entries({
    'Company name': company.name,
    Description: company.description,
    'Contact email': company.contactEmail,
    'Contact phone': company.contactPhone,
    Address: company.address,
    'Employee count': '0',
  }))
    fireEvent.changeText(screen.getByLabelText(label), value);
  await press('Create draft');
  await waitFor(() => expect(attempt).toBe(1));
  expect(screen.getByRole('button', { name: 'Create draft' })).toBeDisabled();
  await press('Create draft');
  expect(attempt).toBe(1);
  await act(async () =>
    finish?.(
      new ApiError('VALIDATION_ERROR', 400, [
        { path: 'contactPhone', code: 'custom' },
      ]),
    ),
  );
  expect(
    await screen.findByText('Contact phone: Check this value and try again.'),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText('Company name')).toHaveDisplayValue(
    company.name,
  );
  expect(screen.getByLabelText('Employee count')).toHaveDisplayValue('0');
  fireEvent.changeText(screen.getByLabelText('Contact phone'), '+92211234568');
  await press('Create draft');
  expect(attempt).toBe(2);
  expect(transport).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      method: 'POST',
      data: expect.objectContaining({
        employeeCount: 0,
        contactPhone: '+92211234568',
      }),
    }),
  );
});

test('keeps the pending workspace closed until a fresh company response is verified', async () => {
  let verified = false;
  mockApi(config => {
    if (config.url === companyPath)
      return verified
        ? company
        : {
            ...company,
            verificationStatus: 'PENDING_REVIEW',
            discoverable: false,
          };
    if (config.url === revisionsPath)
      return page([{ ...revision, status: 'PENDING_REVIEW' }]);
    if (config.url === businessesPath) return page([]);
    throw new ApiError('NOT_FOUND', 404);
  });
  await open();
  expect(await screen.findByText('Business tools locked')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Create business' })).toBeNull();
  expect(
    transport.mock.calls.some(([, config]) => config.url === businessesPath),
  ).toBe(false);
  await press('Verification and history');
  expect(await screen.findByText('Under review')).toBeOnTheScreen();
  expect(
    screen.queryByRole('button', { name: 'Submit for review' }),
  ).toBeNull();
  verified = true;
  await press('Refresh verification status');
  expect(await screen.findByText('Verified')).toBeOnTheScreen();
  await press('Go back');
  expect(
    await screen.findByRole('button', { name: 'Create business' }),
  ).toBeOnTheScreen();
});

test('resubmits selected correction evidence using a stable request key after a network failure', async () => {
  const writes: unknown[] = [];
  mockApi(config => {
    if (config.url === companyPath)
      return {
        ...company,
        verificationStatus: 'CORRECTION_REQUIRED',
        discoverable: false,
      };
    if (config.url === revisionsPath && config.method === 'POST') {
      writes.push(config.data);
      if (writes.length === 1) throw new ApiError('NETWORK');
      return {
        ...revision,
        id: id('7'),
        revision: 2,
        status: 'PENDING_REVIEW',
        previousSubmissionId: revision.id,
        reviewedAt: null,
        decisionNote: null,
      };
    }
    if (config.url === revisionsPath) return page([revision]);
    if (config.url === revisionsPath + '/' + revision.id) return revision;
    if (config.url === revisionsPath + '/' + id('7'))
      return {
        ...revision,
        id: id('7'),
        revision: 2,
        status: 'PENDING_REVIEW',
        previousSubmissionId: revision.id,
        reviewedAt: null,
        decisionNote: null,
      };
    if (config.url === '/media') return page([]);
    throw new ApiError('NOT_FOUND', 404);
  });
  await open({ name: 'Verification' });
  expect(await screen.findByText(revision.decisionNote)).toBeOnTheScreen();
  const include = await screen.findByRole('checkbox', {
    name: 'Include document 1',
  });
  await act(async () => fireEvent.press(include));
  await press('Submit corrected revision');
  expect(
    await screen.findByText(/Your changes are still here/),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('checkbox', { name: 'Include document 1' }),
  ).toBeChecked();
  await press('Submit corrected revision');
  expect(await screen.findByText('Revision 2')).toBeOnTheScreen();
  expect(writes).toHaveLength(2);
  expect(writes[1]).toEqual(writes[0]);
  expect(writes[0]).toMatchObject({
    previousSubmissionId: revision.id,
    documentAssetIds: [document.assetId],
  });
});

test('shows a zero override and saves explicit reset with an updated effective base price', async () => {
  let current = link;
  mockApi(config => {
    if (config.url === companyPath) return company;
    if (config.url === businessPath) return business;
    if (config.url === branchPath) return branch;
    if (config.url === servicePath) return service;
    if (config.url === linkPath) {
      if (config.method === 'PUT') {
        expect(config.data).toEqual({ enabled: true, overridePrice: null });
        current = {
          ...link,
          overridePrice: null,
          effectivePrice: basePrice,
          priceSource: 'BASE',
        };
      }
      return current;
    }
    return page([]);
  });
  await open({
    name: 'OfferingEdit',
    params: {
      businessId: business.id,
      branchId: branch.id,
      serviceId: service.id,
    },
  });
  expect(
    await screen.findByLabelText('Current effective price, PKR 0.00'),
  ).toBeOnTheScreen();
  await press('Reset to base price');
  expect(
    await screen.findByText(
      'Base pricing selected. Save availability to apply.',
    ),
  ).toBeOnTheScreen();
  expect(
    screen.getByLabelText('Current effective price, PKR 0.00'),
  ).toBeOnTheScreen();
  await press('Save availability');
  expect(
    await screen.findByLabelText('Current effective price, PKR 10.00'),
  ).toBeOnTheScreen();
  expect(
    await screen.findByText('Override cleared. Base price now applies.'),
  ).toBeOnTheScreen();
});

test('rejects normalized duplicate coverage and overnight overlap without rounding money', () => {
  const input = {
    name: branch.name,
    address: branch.address,
    contactPhone: branch.contactPhone,
    countryCode: branch.countryCode,
    city: branch.city,
    serviceAreas: ['Garden', 'garden'],
    latitude: '24.86',
    longitude: '67.01',
    timezone: branch.timezone,
    priceCurrencyCode: 'PKR',
    workingHours: branch.workingHours.map(day => ({
      weekday: day.weekday,
      intervals:
        day.weekday === 6
          ? [{ open: '22:00', close: '02:00', overnight: true }]
          : day.weekday === 0
          ? [{ open: '01:00', close: '03:00', overnight: false }]
          : [],
    })),
  };
  const result = branchForm.safeParse(input);
  expect(result.success).toBe(false);
  if (!result.success)
    expect(result.error.issues.map(issue => issue.path[0])).toEqual([
      'serviceAreas',
      'workingHours',
    ]);
  expect(decimalAmount('0')).toBe('0.00');
  expect(decimalAmount('999999999999.9')).toBe('999999999999.90');
});

test('highlights overlapping branch hours and keeps location and hours through a retry', async () => {
  const writes: unknown[] = [];
  jest.spyOn(discoveryApi, 'branchCoverageAreas').mockResolvedValue({
    items: [{ key: 'clifton', name: 'Clifton' }],
    truncated: false,
    source: 'directory',
  });
  const scheduled = {
    ...branch,
    workingHours: branch.workingHours.map(day =>
      day.weekday === 1
        ? {
            ...day,
            intervals: [{ open: '09:00', close: '17:00', overnight: false }],
          }
        : day,
    ),
  };
  mockApi(config => {
    if (config.url === companyPath) return company;
    if (config.url === businessesPath) return page([business]);
    if (config.url === businessPath) return business;
    if (config.url === branchPath) {
      if (config.method === 'PATCH') {
        writes.push(config.data);
        if (writes.length === 1) throw new ApiError('NETWORK');
        return { ...scheduled, ...config.data };
      }
      return scheduled;
    }
    return page([]);
  });
  await open({
    name: 'BranchEdit',
    params: { businessId: business.id, branchId: branch.id },
  });
  await tab('Location');
  await press('Edit coverage areas');
  await act(async () =>
    fireEvent.press(await screen.findByRole('checkbox', { name: 'Clifton' })),
  );
  await press('Apply coverage areas');
  await tab('Hours');
  await press('Monday');
  await press('Add interval');
  fireEvent.changeText(screen.getByLabelText('Opening time 2'), '16:00');
  fireEvent.changeText(screen.getByLabelText('Closing time 2'), '18:30');
  await press('Apply hours');
  expect(await screen.findByText('Intervals overlap')).toBeOnTheScreen();
  expect(writes).toHaveLength(0);
  fireEvent.changeText(screen.getByLabelText('Opening time 2'), '17:30');
  await press('Apply hours');
  await press('Save branch');
  expect(
    await screen.findByText('Couldn’t save this branch'),
  ).toBeOnTheScreen();
  await tab('Location');
  expect(
    screen.getByRole('checkbox', { name: 'Garden', checked: true }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('checkbox', { name: 'Clifton', checked: true }),
  ).toBeOnTheScreen();
  await tab('Hours');
  await press('Monday');
  expect(screen.getByLabelText('Opening time 2')).toHaveDisplayValue('17:30');
  await press('Close');
  await press('Retry save');
  expect(writes).toHaveLength(2);
  expect(writes[0]).toMatchObject({
    serviceAreas: ['Garden', 'Clifton'],
    location: scheduled.location,
  });
  expect(writes[1]).toEqual(writes[0]);
});

test('sets a branch pin and saves only coverage selected for the current city', async () => {
  const writes: unknown[] = [];
  const point = { latitude: 31.49, longitude: 74.34 };
  const lahore = {
    key: 'lahore',
    name: 'Lahore',
    region: 'Punjab',
    center: point,
  };
  mockApi(config => {
    if (config.url === companyPath) return company;
    if (config.url === businessPath) return business;
    if (config.url === branchPath) return branch;
    if (config.url === businessPath + '/branches' && config.method === 'POST') {
      writes.push(config.data);
      return { ...branch, ...config.data };
    }
    return page([]);
  });
  jest.spyOn(discoveryApi, 'cities').mockResolvedValue({
    items: [
      {
        key: 'karachi',
        name: 'Karachi',
        region: 'Sindh',
        center: branch.location,
      },
      lahore,
    ],
    truncated: false,
  });
  const coverage = jest
    .spyOn(discoveryApi, 'branchCoverageAreas')
    .mockImplementation(async key => ({
      items:
        key === 'karachi'
          ? [{ key: 'clifton', name: 'Clifton' }]
          : [
              { key: 'model town', name: 'Model Town' },
              { key: 'johar town', name: 'Johar Town' },
            ],
      truncated: false,
      source: 'directory',
    }));

  await open({ name: 'BranchEdit', params: { businessId: business.id } });
  expect(await screen.findByText('Add branch')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Country code')).toBeNull();
  expect(screen.queryByText('Branch currency')).toBeNull();
  fireEvent.changeText(screen.getByLabelText('Branch name'), 'City branch');
  fireEvent.changeText(screen.getByLabelText('Address'), '8 Main Road');
  fireEvent.changeText(
    screen.getByLabelText('Contact phone'),
    branch.contactPhone,
  );
  await tab('Location');
  await press('Choose a city');
  fireEvent.press(
    await screen.findByRole('radio', { name: 'Karachi · Sindh' }),
  );
  await press('Choose coverage areas');
  fireEvent.press(await screen.findByRole('checkbox', { name: 'Clifton' }));
  await press('Apply coverage areas');
  await press('City: Karachi');
  fireEvent.press(
    await screen.findByRole('radio', { name: 'Lahore · Punjab' }),
  );
  await press('Change city');
  expect(screen.queryByRole('checkbox', { name: 'Clifton' })).toBeNull();
  await press('Choose coverage areas');
  fireEvent.press(await screen.findByRole('checkbox', { name: 'Johar Town' }));
  fireEvent.press(await screen.findByRole('checkbox', { name: 'Model Town' }));
  await press('Apply coverage areas');
  expect(coverage.mock.calls.map(([key]) => key)).toEqual([
    'karachi',
    'lahore',
  ]);
  await press('Set pin on map');
  const map = await screen.findByTestId('branch-pin-map');
  expect(
    screen.getByTestId('company-osm-camera').props.initialViewState.center,
  ).toEqual([point.longitude, point.latitude]);
  fireEvent(map, 'didFinishRenderingMapFully');
  fireEvent.press(map, {
    nativeEvent: { lngLat: [point.longitude, point.latitude] },
  });
  await press('Use this pin');
  await tab('Hours');
  await press('Monday');
  fireEvent(
    await screen.findByRole('switch', { name: 'Open on Monday' }),
    'valueChange',
    true,
  );
  await press('Apply hours');
  await press('Save branch');
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({
    city: 'Lahore',
    serviceAreas: ['Johar Town', 'Model Town'],
    location: point,
    workingHours: expect.arrayContaining([
      {
        weekday: 1,
        intervals: [{ open: '09:00', close: '17:00', overnight: false }],
      },
    ]),
  });
  expect(writes[0]).toMatchObject({
    countryCode: 'PK',
    priceCurrencyCode: 'PKR',
  });
});

test('blocks enablement when the catalogue price uses a different currency', async () => {
  mockApi(config => {
    if (config.url === companyPath) return company;
    if (config.url === businessPath) return business;
    if (config.url === branchPath) return branch;
    if (config.url === servicePath)
      return {
        ...service,
        basePrice: { currencyCode: 'USD', amount: '10.00' },
      };
    if (config.url === linkPath) throw new ApiError('NOT_FOUND', 404);
    return page([]);
  });
  await open({
    name: 'OfferingEdit',
    params: {
      businessId: business.id,
      branchId: branch.id,
      serviceId: service.id,
    },
  });
  const toggle = await screen.findByLabelText('Enable at this branch');
  await act(async () => fireEvent(toggle, 'valueChange', true));
  await press('Save availability');
  expect(
    await screen.findByText('Set a PKR override before enabling this service.'),
  ).toBeOnTheScreen();
  expect(
    transport.mock.calls.some(([, config]) => config.method === 'PUT'),
  ).toBe(false);
});

test('edits a branch override using the branch currency and preserves decimal zero', async () => {
  let current: Offering | null = null;
  mockApi(config => {
    if (config.url === companyPath) return company;
    if (config.url === businessPath) return business;
    if (config.url === branchPath) return branch;
    if (config.url === servicePath) return service;
    if (config.url === linkPath) {
      if (config.method === 'PUT') {
        expect(config.data).toEqual({ enabled: true, overridePrice });
        current = link;
      }
      if (!current) throw new ApiError('NOT_FOUND', 404);
      return current;
    }
    return page([]);
  });
  await open({
    name: 'OfferingEdit',
    params: {
      businessId: business.id,
      branchId: branch.id,
      serviceId: service.id,
    },
  });
  const toggle = await screen.findByRole('switch', {
    name: 'Enable at this branch',
  });
  await act(async () => fireEvent(toggle, 'valueChange', true));
  expect(
    screen.getByRole('radio', { name: 'Use catalogue base' }),
  ).toBeChecked();
  const option = await screen.findByRole('radio', {
    name: 'Set branch override',
  });
  await act(async () => fireEvent.press(option));
  fireEvent.changeText(screen.getByLabelText('Override amount · PKR'), '0');
  await press('Save availability');
  expect(
    await screen.findByLabelText('Current effective price, PKR 0.00'),
  ).toBeOnTheScreen();
});

test('uses the branch calendar day and includes overnight carry across the week boundary', () => {
  const moment = new Date('2026-12-26T19:02:00Z');
  expect(localWeekday('Asia/Karachi', moment)).toBe(0);
  expect(localWeekday('UTC', moment)).toBe(6);
  const hours = branch.workingHours.map(d =>
    d.weekday === 6
      ? {
          ...d,
          intervals: [{ open: '22:00', close: '03:00', overnight: true }],
        }
      : d,
  );
  expect(hoursToday(hours, 0)).toBe('00:00 – 03:00');
  expect(hoursToday(hours, 1)).toBe('Closed');
});

test('list opens the correct profile, hours edit keeps its draft and deactivation requires confirmation', async () => {
  let deletes = 0;
  mockApi(request => {
    if (request.url === companyPath) return company;
    if (request.url === businessPath) return business;
    if (request.url === businessPath + '/branches')
      return page([{ ...branch, active: !deletes }]);
    if (request.url === branchPath && request.method === 'DELETE') {
      deletes++;
      return undefined;
    }
    if (request.url === branchPath) return { ...branch, active: !deletes };
    return page([]);
  });
  await open({ name: 'Business', params: { businessId: business.id } });
  await press('Open branch ' + branch.name);
  await press('Working hours');
  await press('Edit working hours');
  await press('Monday');
  fireEvent(screen.getByLabelText('Open on Monday'), 'valueChange', true);
  await press('Close');
  await press('Monday');
  expect(screen.getByLabelText('Open on Monday')).toHaveProp('value', false);
  await press('Close');
  await tab('Details');
  fireEvent.changeText(screen.getByLabelText('Branch name'), 'Unsaved');
  await press('Go back');
  await press('Keep editing');
  expect(screen.getByLabelText('Branch name')).toHaveDisplayValue('Unsaved');
  await press('Deactivate branch');
  await press('Discard and continue');
  await press('Keep branch active');
  expect(deletes).toBe(0);
  expect(screen.getByLabelText('Branch name')).toHaveDisplayValue(branch.name);
  await press('Deactivate branch');
  const actions = screen.getAllByRole('button', { name: 'Deactivate branch' });
  await act(async () => fireEvent.press(actions[actions.length - 1]!));
  await waitFor(() => expect(deletes).toBe(1));
  await press('Go back');
  expect(await screen.findByText('Inactive branch')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Edit branch' })).toBeNull();
});

test('keeps configured and catalogue rates separate and restores the source list after saving', async () => {
  let saved = link;
  mockApi(request => {
    if (request.url === companyPath) return company;
    if (request.url === businessPath) return business;
    if (request.url === branchPath) return branch;
    if (request.url === branchPath + '/services') return page([saved]);
    if (request.url === businessPath + '/services') return page([service]);
    if (request.url === servicePath) return service;
    if (request.url === linkPath) {
      if (request.method === 'PUT') {
        expect(request.data).toEqual({ enabled: true, overridePrice: null });
        saved = {
          ...link,
          overridePrice: null,
          effectivePrice: basePrice,
          priceSource: 'BASE',
        };
      }
      return saved;
    }
    return page([]);
  });
  await open({
    name: 'Branch',
    params: { businessId: business.id, branchId: branch.id },
  });
  await press('Services & prices');
  expect(await screen.findByText('PKR 0.00')).toBeTruthy();
  await tab('Catalogue');
  expect(await screen.findByText('PKR 10.00')).toBeTruthy();
  await press('Price and availability for ' + service.name);
  await press('Reset to base price');
  expect(screen.getByLabelText('After saving, PKR 10.00')).toBeTruthy();
  await press('Save availability');
  expect(await screen.findByText('Branch service saved')).toBeTruthy();
  expect(
    screen.getByRole('tab', { name: 'Catalogue', selected: true }),
  ).toBeTruthy();
  await tab('Configured');
  expect(await screen.findByText('PKR 10.00')).toBeTruthy();
});
