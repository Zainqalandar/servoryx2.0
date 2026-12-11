import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { XIcon } from './icons';
import { copy } from '../content/copy';
import { useAppTheme } from '../theme/ThemeProvider';
import { useReducedMotion } from '../theme/useReducedMotion';
import { AppText } from './AppText';
import { Button, IconButton } from './Button';

const OverlayContext = createContext<
  ((id: string, open: boolean) => void) | undefined
>(undefined);

export function SheetProvider({ children }: React.PropsWithChildren) {
  const [openSheets, setOpenSheets] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const register = useCallback(
    (id: string, open: boolean) =>
      setOpenSheets(current => {
        if (current.has(id) === open) return current;
        const next = new Set(current);
        if (open) next.add(id);
        else next.delete(id);
        return next;
      }),
    [],
  );
  return (
    <OverlayContext.Provider value={register}>
      <BottomSheetModalProvider>
        <View
          style={styles.flex}
          accessibilityElementsHidden={openSheets.size > 0}
          importantForAccessibility={
            openSheets.size > 0 ? 'no-hide-descendants' : 'auto'
          }
        >
          {children}
        </View>
      </BottomSheetModalProvider>
    </OverlayContext.Provider>
  );
}

export function Sheet({
  visible,
  title,
  onClose,
  children,
  returnFocusTo,
}: React.PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  returnFocusTo?: React.RefObject<React.ComponentRef<typeof View> | null>;
}>) {
  const modal = useRef<BottomSheetModal>(null);
  const heading = useRef<React.ComponentRef<typeof Text>>(null);
  const focusFrame = useRef<number | undefined>(undefined);
  const register = useContext(OverlayContext);
  if (!register) throw new Error('Sheet requires SheetProvider');
  const id = useId();
  const { colors, space, radius, motion } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const animation = useMemo(
    () => ({ duration: motion.normal }),
    [motion.normal],
  );
  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
        accessibilityLabel={copy.common.close}
      />
    ),
    [],
  );

  useEffect(() => {
    if (visible) {
      register(id, true);
      modal.current?.present();
    } else modal.current?.dismiss();
  }, [visible, register, id]);
  useEffect(
    () => () => {
      register(id, false);
      if (focusFrame.current !== undefined)
        cancelAnimationFrame(focusFrame.current);
    },
    [register, id],
  );
  useEffect(() => {
    if (!visible) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      modal.current?.dismiss();
      return true;
    });
    return () => listener.remove();
  }, [visible]);

  return (
    <BottomSheetModal
      ref={modal}
      enableDynamicSizing
      enablePanDownToClose
      topInset={insets.top}
      maxDynamicContentSize={height - insets.top - space[24]}
      backdropComponent={backdrop}
      animationConfigs={animation}
      overrideReduceMotion={reduced ? ReduceMotion.Always : ReduceMotion.Never}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      onChange={index => {
        if (index >= 0 && heading.current)
          AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
      }}
      onDismiss={() => {
        register(id, false);
        onClose();
        if (returnFocusTo?.current)
          focusFrame.current = requestAnimationFrame(() => {
            if (returnFocusTo.current)
              AccessibilityInfo.sendAccessibilityEvent(
                returnFocusTo.current,
                'focus',
              );
          });
      }}
      backgroundStyle={{
        backgroundColor: colors.surface,
        borderRadius: radius.feature,
      }}
      handleIndicatorStyle={{ backgroundColor: colors.controlBorder }}
    >
      <BottomSheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: space[20],
          paddingBottom: Math.max(insets.bottom, space[24]),
          gap: space[20],
        }}
      >
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={() => modal.current?.dismiss()}
          style={{ gap: space[20] }}
        >
          <View style={[styles.heading, { gap: space[12] }]}>
            <AppText
              ref={heading}
              variant="section"
              accessibilityRole="header"
              style={styles.flex}
            >
              {title}
            </AppText>
            <IconButton
              label={copy.common.close}
              icon={XIcon}
              onPress={() => modal.current?.dismiss()}
            />
          </View>
          {children}
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

export function ConfirmSheet({
  title,
  message,
  visible,
  onClose,
  onConfirm,
  confirmLabel,
  busy = false,
}: {
  title: string;
  message: string;
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  confirmLabel: string;
  busy?: boolean;
}) {
  return (
    <Sheet title={title} visible={visible} onClose={onClose}>
      <AppText color="muted">{message}</AppText>
      <Button
        label={confirmLabel}
        variant="destructive"
        loading={busy}
        onPress={onConfirm}
      />
      <Button label={copy.common.close} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  heading: { flexDirection: 'row', alignItems: 'flex-start' },
});
