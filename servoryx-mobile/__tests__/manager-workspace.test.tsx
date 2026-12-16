import React from 'react';
import { Linking, Share } from 'react-native';
import type { AxiosRequestConfig } from 'axios';
import { NavigationContainer } from '@react-navigation/native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderUI } from './support/render';
import { AppNavigator } from '../src/app/AppNavigator';
import { CompanyNavigator } from '../src/app/navigation/ShellNavigators';
import { publicConfig } from '../src/config/publicConfig';
import { parseInviteLink } from '../src/features/manager/accessApi';
import { hasGrant, toggleAction } from '../src/features/manager/grants';
import { ApiError, send } from '../src/services/http';
import { queryClient } from '../src/services/queryClient';
import { authorized, currentAccount, startSession, updateProfile, useSession } from '../src/services/session';

jest.mock('../src/services/session', () => ({
  ...jest.requireActual('../src/services/session'),
  authorized: jest.fn(),
  currentAccount: jest.fn(jest.requireActual('../src/services/session').currentAccount),
  updateProfile: jest.fn(jest.requireActual('../src/services/session').updateProfile),
  restoreSession: jest.fn().mockResolvedValue(undefined),
  startSession: jest.fn(),
}));
jest.mock('../src/services/http', () => ({
  ...jest.requireActual('../src/services/http'),
  send: jest.fn(),
}));

const id = (value: string) => value.repeat(24);
const utc = '2026-12-12T00:00:00.000Z';
const accountId = id('a');
const member = {
  id: id('1'),
  accountId,
  companyId: id('2'),
  status: 'ACTIVE' as const,
  companyName: 'Garden Services',
  createdAt: utc,
};
const businessId = id('3');
const branchId = id('4');
const branch = {
  id: branchId,
  businessId,
  name: 'Garden Branch',
  address: 'Garden Road',
  contactPhone: '+92211234567',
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
const grant = {
  id: id('5'),
  scope: 'BRANCH' as const,
  targetId: branchId,
  businessId,
  active: true,
  targetAvailable: true,
  targetName: branch.name,
  businessName: 'Garden Plumbing',
  businessType: 'PLUMBING' as const,
  actions: ['BRANCH_READ', 'BRANCH_UPDATE', 'BRANCH_SERVICE_MANAGE'] as const,
};
const session = { state: 'active', role: 'MANAGER', accountId } as const;
const branchPath = '/manager/businesses/' + businessId + '/branches';
const page = (items: unknown[]) => ({
  items,
  page: { limit: 20, hasMore: false, nextCursor: null },
});
const managerTransport = jest.mocked(authorized);
const publicTransport = jest.mocked(send);
const token = 'A'.repeat(43);
const sampleLink = 'servoryx-company://manager-invite#token=' + token;
const originalAudience = publicConfig.audience;

function api(mock: (config: AxiosRequestConfig) => unknown) {
  managerTransport.mockImplementation(async (schema, config) =>
    schema.parse(await mock(config)),
  );
}
async function press(label: string) {
  const item = await screen.findByRole(
    'button',
    { name: label },
    { timeout: 3500 },
  );
  await act(async () => fireEvent.press(item));
}
function Profile() {
  return null;
}

beforeEach(() => {
  queryClient.clear();
  publicConfig.audience = 'COMPANY';
  useSession.setState({ session, online: true });
  managerTransport.mockReset();
  publicTransport.mockReset();
  jest.mocked(currentAccount).mockImplementation(jest.requireActual('../src/services/session').currentAccount);
  jest.mocked(updateProfile).mockImplementation(jest.requireActual('../src/services/session').updateProfile);
  jest.mocked(startSession).mockReset();
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(null);
});
afterEach(() => {
  queryClient.clear();
  publicConfig.audience = originalAudience;
  jest.restoreAllMocks();
});

test.each(['OWNER', 'MANAGER'] as const)(
  '%s Company Account opens the existing profile editor and only exposes eligible settings',
  async role => {
    const identity = {
      id: accountId,
      name: 'Test Company User',
      email: 'company@example.test',
      role,
      createdAt: utc,
    };
    useSession.setState({ session: { ...session, role } });
    api(() => page([]));
    jest.mocked(currentAccount).mockResolvedValue(identity);
    jest
      .mocked(updateProfile)
      .mockImplementation(async name => ({ ...identity, name }));
    await renderUI(<AppNavigator />);
    const accountTab = await screen.findByRole('tab', { name: 'Account' });
    await act(async () => fireEvent.press(accountTab));
    expect(await screen.findByText('Test Company User')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Change photo' })).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Change password' }),
    ).toBeNull();
    if (role === 'OWNER') {
      await press('Verification documents');
      expect(
        await screen.findByRole('button', { name: 'View earlier uploads' }),
      ).toBeOnTheScreen();
      await press('Back to account');
    } else {
      expect(
        screen.queryByRole('button', { name: 'Verification documents' }),
      ).toBeNull();
    }
    await press('Edit profile');
    fireEvent.changeText(
      await screen.findByLabelText('Full name'),
      'Updated Company User',
    );
    await press('Save profile');
    expect(await screen.findByText('Profile saved.')).toBeOnTheScreen();
    await press('Back to account');
    expect(await screen.findByText('Updated Company User')).toBeOnTheScreen();
  },
);

test('parses only canonical invitation links and enforces action-specific grant inheritance', () => {
  expect(parseInviteLink(sampleLink)).toBe(token);
  for (const value of [
    sampleLink + '\n',
    sampleLink + '&role=ADMIN',
    sampleLink.replace('#', '?'),
    sampleLink.replace('manager-invite', 'different-host'),
    sampleLink.replace('manager-invite', 'x@manager-invite'),
  ]) {
    expect(parseInviteLink(value)).toBeNull();
  }
  const branchGrant = { ...grant, actions: [...grant.actions] };
  expect(hasGrant([branchGrant], 'BRANCH_UPDATE', businessId, branchId)).toBe(
    true,
  );
  expect(hasGrant([branchGrant], 'BRANCH_UPDATE', businessId, id('6'))).toBe(
    false,
  );
  expect(
    hasGrant(
      [{ ...branchGrant, actions: ['CATALOGUE_MANAGE'] }],
      'CATALOGUE_MANAGE',
      businessId,
    ),
  ).toBe(false);
  expect(
    hasGrant(
      [{ ...branchGrant, scope: 'BUSINESS', targetId: businessId }],
      'BRANCH_UPDATE',
      businessId,
      id('6'),
    ),
  ).toBe(true);
  expect(toggleAction([], 'BRANCH_SERVICE_MANAGE')).toEqual([
    'BRANCH_READ',
    'BRANCH_SERVICE_MANAGE',
  ]);
  expect(
    toggleAction(['INQUIRY_READ', 'INQUIRY_REPLY'], 'INQUIRY_READ'),
  ).toEqual([]);
});

test('cold link enrolls with the invited email and uses the ordinary session service', async () => {
  useSession.setState({ session: { state: 'guest' } });
  jest.mocked(Linking.getInitialURL).mockResolvedValue(sampleLink);
  publicTransport.mockImplementation(async schema =>
    schema.parse({
      membership: member,
      grants: [grant],
    }),
  );
  jest.mocked(startSession).mockImplementation(async () => {
    useSession.setState({ session });
  });
  api(config =>
    config.url === '/manager/memberships' ? page([member]) : page([]),
  );
  await renderUI(<AppNavigator />);
  expect(await screen.findByText('Manager invitation')).toBeOnTheScreen();
  fireEvent.changeText(
    screen.getByLabelText('Work email'),
    ' MANAGER@example.test ',
  );
  fireEvent.changeText(screen.getByLabelText('Full name'), 'Test Manager');
  fireEvent.changeText(screen.getByLabelText('Password'), 'test-only-password');
  await press('Create Manager account');
  expect(await screen.findByText('Access added')).toBeOnTheScreen();
  expect(publicTransport).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      url: '/invitations/enroll',
      method: 'POST',
      data: {
        name: 'Test Manager',
        email: 'manager@example.test',
        password: 'test-only-password',
        token,
      },
    }),
  );
  expect(startSession).toHaveBeenCalledWith({
    email: 'manager@example.test',
    password: 'test-only-password',
  });
});

test('an existing Manager sees expired or already-used feedback on the same invite accept route', async () => {
  jest.mocked(Linking.getInitialURL).mockResolvedValue(sampleLink);
  api(config => {
    if (config.url === '/invitations/accept')
      throw new ApiError('NOT_FOUND', 404);
    return page([]);
  });
  await renderUI(<AppNavigator />);
  await press('Accept invitation');
  expect(
    await screen.findByText(/expired, revoked, already used/),
  ).toBeOnTheScreen();
  await press('Close invitation');
  expect(screen.queryByText('Manager invitation')).toBeNull();
});

test('branch-only scope filters assignments and purges editor history after a denied protected update', async () => {
  let revoked = false;
  api(config => {
    if (config.url === '/manager/memberships') return page([member]);
    if (config.url === '/manager/memberships/' + member.id + '/grants')
      return page(revoked ? [] : [grant]);
    if (config.url === branchPath)
      return page([
        branch,
        { ...branch, id: id('6'), name: 'Unassigned Branch' },
      ]);
    if (config.url === branchPath + '/' + branchId) {
      if (config.method === 'PATCH') {
        revoked = true;
        throw new ApiError('NOT_FOUND', 404);
      }
      return branch;
    }
    throw new ApiError('NOT_FOUND', 404);
  });
  await renderUI(
    <NavigationContainer>
      <CompanyNavigator role="MANAGER" profile={Profile} />
    </NavigationContainer>,
  );
  await press('Open assigned workspace');
  await press('Open branch Garden Branch');
  expect(screen.queryByText('Unassigned Branch')).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Open shared catalogue' }),
  ).toBeNull();
  await press('Edit branch details');
  fireEvent.changeText(
    await screen.findByLabelText('Branch name'),
    'Changed branch',
  );
  await press('Save branch');
  expect(await screen.findByText('Access changed')).toBeOnTheScreen();
  await press('Refresh access');
  expect(await screen.findByText('No work assigned')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Go back' })).toBeNull();
  expect(screen.queryByLabelText('Branch name')).toBeNull();
  expect(
    queryClient.getQueriesData({
      queryKey: ['manager', accountId, 'operations'],
    }),
  ).toEqual([]);
  await waitFor(() =>
    expect(
      managerTransport.mock.calls.some(
        ([, config]) => config.method === 'PATCH',
      ),
    ).toBe(true),
  );
});

test('Owner review names the branch and includes required read access when issuing an invitation', async () => {
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
  const owner = { ...session, role: 'OWNER' } as const;
  useSession.setState({ session: owner });
  const ownerBusiness = {
    id: businessId,
    companyId: member.companyId,
    name: 'Garden Plumbing',
    description: 'Fixture',
    type: 'PLUMBING',
    active: true,
    createdAt: utc,
    updatedAt: utc,
  };
  const issue = jest.fn();
  api(config => {
    switch (config.url) {
      case '/owner/company':
        return {
          id: member.companyId,
          name: member.companyName,
          description: 'Fixture',
          address: branch.address,
          contactPhone: branch.contactPhone,
          contactEmail: 'owner@example.test',
          employeeCount: 6,
          logo: null,
          cover: null,
          active: true,
          verificationStatus: 'VERIFIED',
          discoverable: true,
          updatedAt: utc,
        };
      case '/owner/businesses':
        return page([ownerBusiness]);
      case '/owner/businesses/' + businessId + '/branches':
        return page([branch]);
      case '/owner/invitations':
        if (config.method === 'POST') {
          issue(config.data);
          return {
            invitation: {
              id: id('7'),
              invitedEmail: 'manager@example.test',
              status: 'PENDING',
              expiresAt: '2030-12-12T00:00:00.000Z',
              createdAt: utc,
              grants: config.data.grants,
            },
            inviteToken: token,
            invitationLink: sampleLink,
          };
        }
        return page([]);
      case '/owner/memberships':
        return page([]);
      default:
        return page([]);
    }
  });
  await renderUI(
    <NavigationContainer>
      <CompanyNavigator role="OWNER" profile={Profile} />
    </NavigationContainer>,
  );
  await press('Open workspace');
  await press('Manage team access');
  await press('Invite manager');
  fireEvent.changeText(
    screen.getByLabelText('Work email'),
    'manager@example.test',
  );
  await press('Choose a branch');
  const scope = await screen.findByRole('radio', { name: branch.name });
  await act(async () => fireEvent.press(scope));
  expect(
    screen.queryByRole('checkbox', { name: 'Manage the shared catalogue' }),
  ).toBeNull();
  const price = await screen.findByRole('checkbox', {
    name: 'Manage branch availability and pricing',
  });
  await act(async () => fireEvent.press(price));
  await press('Review invitation');
  expect(
    await screen.findByText('Garden Plumbing / Garden Branch'),
  ).toBeOnTheScreen();
  expect(screen.getByText('Read branch details')).toBeOnTheScreen();
  expect(
    screen.getByText('Manage branch availability and pricing'),
  ).toBeOnTheScreen();
  await press('Create invitation');
  expect(
    await screen.findByRole('button', { name: 'Share invitation link' }),
  ).toBeOnTheScreen();
  expect(issue).toHaveBeenCalledWith({
    email: 'manager@example.test',
    expiresInHours: 48,
    grants: [
      {
        scope: 'BRANCH',
        targetId: branchId,
        actions: ['BRANCH_READ', 'BRANCH_SERVICE_MANAGE'],
      },
    ],
  });
  await press('Share invitation link');
  expect(share).toHaveBeenCalledWith({
    message: expect.stringContaining(sampleLink),
  });
  expect(
    JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map(query => query.state.data),
    ),
  ).not.toContain(token);
});

test('switches company scopes without keeping the previously assigned catalogue or query data', async () => {
  const other = {
    ...member,
    id: id('8'),
    companyId: id('9'),
    companyName: 'Other Company',
  };
  const otherBusiness = id('b');
  api(config => {
    if (config.url === '/manager/memberships') return page([member, other]);
    if (config.url === '/manager/memberships/' + member.id + '/grants')
      return page([grant]);
    if (config.url === '/manager/memberships/' + other.id + '/grants')
      return page([
        {
          ...grant,
          id: id('c'),
          targetId: otherBusiness,
          scope: 'BUSINESS',
          businessId: otherBusiness,
          targetName: 'Other Electrical',
          businessName: 'Other Electrical',
          businessType: 'ELECTRICAL',
          actions: ['BRANCH_READ', 'CATALOGUE_MANAGE'],
        },
      ]);
    if (config.url === branchPath) return page([branch]);
    return page([]);
  });
  await renderUI(
    <NavigationContainer>
      <CompanyNavigator role="MANAGER" profile={Profile} />
    </NavigationContainer>,
  );
  expect(await screen.findByText('Edit branch details')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Switch company' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Company analytics' })).toBeNull();
  await press('Open assigned workspace');
  expect(
    await screen.findByRole('button', { name: 'Open branch Garden Branch' }),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Open shared catalogue' })).toBeNull();
  await press('Company: Garden Services');
  const next = await screen.findByRole('radio', { name: 'Other Company' });
  await act(async () => fireEvent.press(next));
  expect(
    await screen.findByRole('button', { name: 'Open shared catalogue' }),
  ).toBeOnTheScreen();
  expect(
    screen.queryByRole('button', { name: 'Open branch Garden Branch' }),
  ).toBeNull();
  await waitFor(() =>
    expect(
      queryClient.getQueriesData({
        queryKey: ['manager', accountId, 'operations', member.id],
      }),
    ).toEqual([]),
  );
});
