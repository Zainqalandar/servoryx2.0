import React from 'react';
import { AccessibilityInfo, useWindowDimensions } from 'react-native';
import { act, renderHook, screen } from '@testing-library/react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { AppText } from '../src/components/AppText';
import { Screen } from '../src/components/Screen';
import { SelectField } from '../src/components/SelectField';
import { OfflineBanner } from '../src/components/States';
import { useReducedMotion } from '../src/theme/useReducedMotion';
import { lightColors, darkColors } from '../src/theme/tokens';
import { renderUI } from './support/render';

function luminance(hex: string) {
  const rgb = hex
    .replace('#', '')
    .match(/../g)!
    .map(value => parseInt(value, 16) / 255)
    .map(value =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test.each([
  ['light', lightColors],
  ['dark', darkColors],
] as const)(
  '%s semantic text and control pairs meet contrast targets',
  (_, colors) => {
    for (const [foreground, background] of [
      ['ink', 'canvas'],
      ['ink', 'surface'],
      ['muted', 'surface'],
      ['muted', 'canvas'],
      ['onPrimary', 'primary'],
      ['onDanger', 'danger'],
      ['primary', 'primarySoft'],
      ['danger', 'dangerSoft'],
      ['success', 'successSoft'],
      ['warningInk', 'warningSoft'],
      ['onFeature', 'feature'],
      ['featureMuted', 'feature'],
    ] as const) {
      expect(
        contrast(colors[foreground], colors[background]),
      ).toBeGreaterThanOrEqual(4.5);
    }
    expect(
      contrast(colors.controlBorder, colors.surface),
    ).toBeGreaterThanOrEqual(3);
  },
);

test('small width and enlarged text retain safe-area padding and unconstrained text', async () => {
  const dimensions = jest
    .spyOn(require('react-native'), 'useWindowDimensions')
    .mockReturnValue({
      width: 320,
      height: 640,
      scale: 1,
      fontScale: 2.5,
    } as ReturnType<typeof useWindowDimensions>);
  try {
    await renderUI(
      <SafeAreaInsetsContext.Provider
        value={{ top: 47, bottom: 34, left: 44, right: 0 }}
      >
        <Screen testID="safe-screen">
          <AppText>
            Long company names can wrap at a large text setting.
          </AppText>
        </Screen>
      </SafeAreaInsetsContext.Provider>,
    );
    expect(
      screen.getByTestId('safe-screen').props.contentContainerStyle,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          paddingTop: 67,
          paddingBottom: 58,
          paddingLeft: 44,
          paddingRight: 20,
        }),
      ]),
    );
    expect(
      screen.getByText('Long company names can wrap at a large text setting.'),
    ).toHaveProp('allowFontScaling', true);
    expect(
      screen.getByText('Long company names can wrap at a large text setting.')
        .props.numberOfLines,
    ).toBeUndefined();
  } finally {
    dimensions.mockRestore();
  }
});

test('reduced motion responds to live OS changes and removes the listener', async () => {
  const remove = jest.fn();
  let listener: ((enabled: boolean) => void) | undefined;
  const original = AccessibilityInfo.addEventListener;
  const subscribe = jest
    .spyOn(AccessibilityInfo, 'addEventListener')
    .mockImplementation((event, callback) => {
      if (event === 'reduceMotionChanged') {
        listener = callback as (enabled: boolean) => void;
        return { remove };
      }
      return original(event, callback);
    });
  try {
    const result = renderHook(() => useReducedMotion());
    await act(async () => listener?.(false));
    expect(result.result.current).toBe(false);
    await act(async () => listener?.(true));
    expect(result.result.current).toBe(true);
    result.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  } finally {
    subscribe.mockRestore();
  }
});

test('offline feedback and the current company are accessible without relying on hints', async () => {
  const subscription = jest
    .spyOn(AccessibilityInfo, 'addEventListener')
    .mockReturnValue({ remove: jest.fn() });
  const rendered = await renderUI(
    <>
      <OfflineBanner message="Reconnect to refresh branch listings." />
      <SelectField
        label="Company"
        triggerText="Switch company"
        value="a"
        options={[{ value: 'a', label: 'Demo Harbor Plumbing' }]}
        onChange={jest.fn()}
      />
    </>,
  );
  try {
    expect(
      screen.getByRole('alert', {
        name: 'You’re offline. Reconnect to refresh branch listings.',
      }),
    ).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(screen.getByRole('button', { name: 'Switch company' })).toHaveProp(
      'accessibilityValue',
      { text: 'Demo Harbor Plumbing' },
    );
  } finally {
    await rendered.unmountAsync();
    subscription.mockRestore();
  }
});
