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
