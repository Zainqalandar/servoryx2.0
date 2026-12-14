import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { screen, userEvent } from '@testing-library/react-native';
import type { AppStack } from '../src/app/navigation/types';
import { Button } from '../src/components/Button';
import { uploadMedia, fetchMediaTicket } from '../src/features/media/mediaApi';
import { selectPhoto } from '../src/features/media/pickers';
import { ShowcaseEditor } from '../src/features/showcase/ShowcaseEditor';
import {
  ManageShowcaseScreen,
  PublicShowcaseScreen,
  ShowcaseDetailScreen,
} from '../src/features/showcase/ShowcaseScreens';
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
jest.mock('../src/features/media/mediaApi', () => ({
  ...jest.requireActual('../src/features/media/mediaApi'),
  uploadMedia: jest.fn(),
  fetchMediaTicket: jest.fn(),
}));
jest.mock('../src/features/media/pickers', () => ({
  selectPhoto: jest.fn(),
  selectPdf: jest.fn(),
}));

const id = (digit: string) => digit.repeat(24);
const target = {
  kind: 'products',
  scope: 'BUSINESS',
  targetId: id('a'),
} as const;
const postScope = {
  kind: 'portfolio',
  scope: 'BRANCH',
  targetId: id('b'),
} as const;
const scopePath = (
  isPublic: boolean,
  scope = target.scope,
  kind = target.kind,
  targetId = target.targetId,
) =>
  '/' +
  (isPublic ? 'public' : 'company') +
  '/showcase/' +
  kind +
  '/' +
  scope +
  '/' +
  targetId;
const image = {
  assetId: 'sample-image',
  resourceType: 'image',
  visibility: 'PUBLIC',
} as const;
const product = {
  id: id('1'),
  createdAt: '2026-12-14T04:00:00.000Z',
  name: 'Brass valve',
  description: 'A quarter-turn fitting.',
  price: { amount: '0.00', currencyCode: 'PKR' },
  image,
};
const pagination = { limit: 20, hasMore: false, nextCursor: null };
const Stack = createNativeStackNavigator<AppStack>();
const nav = (children: React.ReactNode) =>
  renderUI(
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{ animation: 'none', headerShown: false }}
      >
        {children}
      </Stack.Navigator>
    </NavigationContainer>,
  );
const user = userEvent.setup();
const press = async (name: string) => {
  await user.press(await screen.findByRole('button', { name }));
};

beforeEach(() => {
  jest.clearAllMocks();
  queryClient.clear();
  useSession.setState({
    session: { state: 'active', role: 'OWNER', accountId: id('f') },
    online: true,
  });
  jest
    .mocked(fetchMediaTicket)
    .mockRejectedValue(new ApiError('MEDIA_UNAVAILABLE', 503));
});

test('keeps a product draft through upload and save failures, then saves the same key and zero price', async () => {
  const bodies: unknown[] = [];
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    if (request.method === 'POST') {
      bodies.push(request.data);
      if (bodies.length === 1) throw new ApiError('NETWORK');
      return schema.parse({ ...product, active: true, status: 'ACTIVE' });
    }
    return schema.parse({
      scopeName: 'Business fixture',
      items: [],
      page: pagination,
    });
  });
  jest.mocked(selectPhoto).mockResolvedValue({
    uri: 'file:///fixture.png',
    type: 'image/png',
    name: 'fixture.png',
    size: 1000,
  });
  jest
    .mocked(uploadMedia)
    .mockRejectedValueOnce(new ApiError('MEDIA_UNAVAILABLE', 503))
    .mockResolvedValueOnce({
      ref: image,
      purpose: 'PRODUCT_IMAGE',
      status: 'UPLOADED',
      bytes: 300,
      mimeType: 'image/webp',
    });
  await nav(
    <>
      <Stack.Screen name="Session">
        {({ navigation }) => (
          <Button
            label="Add fixture product"
            onPress={() => navigation.navigate('EditShowcase', target)}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="EditShowcase" component={ShowcaseEditor} />
    </>,
  );
  await press('Add fixture product');
  await press('Save product');
  expect(
    await screen.findByText('Upload a product image before saving.'),
  ).toBeTruthy();
  expect(bodies).toHaveLength(0);
  await user.type(screen.getByLabelText('Product name'), product.name);
  await user.type(screen.getByLabelText('Description'), product.description);
  await user.type(
    screen.getByLabelText('Optional price'),
    product.price.amount,
  );
  await press('Choose photo');
  await press('Upload file');
  expect(await screen.findByText('Upload failed')).toBeTruthy();
  await press('Retry upload');
  expect(
    await screen.findByRole('button', { name: 'Remove image' }),
  ).toBeTruthy();
  expect(uploadMedia).toHaveBeenCalledWith(
    { purpose: 'PRODUCT_IMAGE', businessId: target.targetId },
    expect.anything(),
    expect.any(String),
    expect.anything(),
    expect.any(Function),
  );
  await press('Save product');
  expect(await screen.findByText(/Your draft is still here/)).toBeTruthy();
  expect(screen.getByLabelText('Description')).toHaveDisplayValue(
    product.description,
  );
  await press('Save product');
  expect(
    await screen.findByRole('button', { name: 'Add fixture product' }),
  ).toBeTruthy();
  expect(bodies).toEqual([
    {
      name: product.name,
      description: product.description,
      imageAssetId: image.assetId,
      price: product.price,
      requestKey: expect.any(String),
    },
    bodies[0],
  ]);
});

test('public gallery follows a product into details and exposes a retry when media fails', async () => {
  useSession.setState({
    session: { state: 'active', role: 'CUSTOMER', accountId: id('e') },
  });
  jest.mocked(send).mockImplementation(async (schema, request) => {
    if (request.url === scopePath(true))
      return schema.parse({
        scopeName: 'Business fixture',
        items: [product],
        page: pagination,
      });
    expect(request.url).toBe(scopePath(true) + '/' + product.id);
    return schema.parse({ scopeName: 'Business fixture', item: product });
  });
  await nav(
    <>
      <Stack.Screen
        name="PublicShowcase"
        component={PublicShowcaseScreen}
        initialParams={target}
      />
      <Stack.Screen name="ShowcaseDetail" component={ShowcaseDetailScreen} />
    </>,
  );
  await press('View Brass valve');
  expect(await screen.findByText(product.description)).toBeTruthy();
  expect((await screen.findAllByText('PKR 0.00')).length).toBeGreaterThan(0);
  await press('Retry photo');
  expect(await screen.findByText('Photo unavailable')).toBeTruthy();
});

test('revoked branch portfolio access stops paging and removes scoped content', async () => {
  useSession.setState({
    session: { state: 'active', role: 'MANAGER', accountId: id('d') },
  });
  const caption = 'Installed a new fitting';
  jest.mocked(authorized).mockImplementation(async (schema, request) => {
    expect(request.url).toBe(
      '/company/showcase/portfolio/BRANCH/' + postScope.targetId,
    );
    if (request.params.cursor) throw new ApiError('FORBIDDEN', 403);
    return schema.parse({
      scopeName: 'Branch fixture',
      items: [
        {
          id: product.id,
          createdAt: product.createdAt,
          caption,
          media: [image],
          active: true,
          status: 'ACTIVE',
        },
      ],
      page: { limit: 1, hasMore: true, nextCursor: 'next_page' },
    });
  });
  await nav(
    <Stack.Screen
      name="ManageShowcase"
      component={ManageShowcaseScreen}
      initialParams={postScope}
    />,
  );
  expect(await screen.findByText(caption)).toBeTruthy();
  await press('Load more');
  expect(await screen.findByText('Workspace unavailable')).toBeTruthy();
  expect(screen.queryByText(caption)).toBeNull();
  expect(
    screen.queryByRole('button', { name: 'Add portfolio post' }),
  ).toBeNull();
});
