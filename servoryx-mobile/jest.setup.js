/* eslint-env jest */
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
require('react-native-reanimated').setUpTests();

// Native sheet/portal boundary only. Our controls, navigation, form state and
// accessibility behavior stay real. This cannot verify native drags/animation.
jest.mock('@gorhom/bottom-sheet', () =>
  require('./__tests__/support/BottomSheetMock'),
);

jest.mock('react-native-config', () => ({
  APP_AUDIENCE: 'CUSTOMER',
  API_ORIGIN: 'https://api.example.test',
}));
jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: () => () => undefined,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'deviceOnly' },
  getGenericPassword: jest.fn().mockResolvedValue(false),
  setGenericPassword: jest.fn().mockResolvedValue({}),
  resetGenericPassword: jest.fn().mockResolvedValue(true),
}));
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn().mockResolvedValue({ didCancel: true }),
}));
jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(),
  types: { pdf: 'application/pdf' },
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: error => typeof error?.code === 'string',
}));

jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Map = React.forwardRef(function MockMap(props, ref) {
    React.useImperativeHandle(ref, () => ({
      animateToRegion: jest.fn(),
      fitToCoordinates: jest.fn(),
    }));
    return React.createElement(View, { ...props, testID: 'native-map' });
  });
  const Marker = props =>
    React.createElement(View, { ...props, testID: 'saved-marker' });
  return { __esModule: true, default: Map, Marker };
});

jest.mock('@maplibre/maplibre-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const camera = { easeTo: jest.fn(), fitBounds: jest.fn(), zoomTo: jest.fn(), jumpTo: jest.fn() };
  return {
    Map: props => React.createElement(View, props),
    mockCompanyCamera: camera,
    GeoJSONSource: props =>
      React.createElement(View, { ...props, testID: props.id }),
    Layer: () => null,
    Camera: React.forwardRef(function MockCamera(props, ref) {
      React.useImperativeHandle(ref, () => camera);
      return React.createElement(View, { ...props, testID: 'company-osm-camera' });
    }),
    Marker: props =>
      React.createElement(View, { ...props, testID: 'company-osm-marker' }),
  };
});

jest.mock('@react-native-community/geolocation', () => ({
  setRNConfiguration: jest.fn(),
  getCurrentPosition: jest.fn(),
}));
