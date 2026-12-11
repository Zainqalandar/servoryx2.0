import React, {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react';
import { ScrollView, View } from 'react-native';

type Portal = {
  publish: (key: string, content: React.ReactNode) => void;
  remove: (key: string) => void;
};
const PortalContext = createContext<Portal | undefined>(undefined);
export function BottomSheetModalProvider({
  children,
}: React.PropsWithChildren) {
  const [portals, setPortals] = useState<Record<string, React.ReactNode>>({});
  const publish = useCallback(
    (key: string, content: React.ReactNode) =>
      setPortals(current => ({ ...current, [key]: content })),
    [],
  );
  const remove = useCallback(
    (key: string) =>
      setPortals(current => {
        if (!(key in current)) return current;
        const next = { ...current };
        delete next[key];
        return next;
      }),
    [],
  );
  const value = useMemo(() => ({ publish, remove }), [publish, remove]);
  return (
    <PortalContext.Provider value={value}>
      {children}
      {Object.entries(portals).map(([id, node]) => (
        <View key={id}>{node}</View>
      ))}
    </PortalContext.Provider>
  );
}
export const BottomSheetModal = forwardRef(function SheetBoundary(
  { children, onDismiss }: React.PropsWithChildren<{ onDismiss?: () => void }>,
  ref,
) {
  const context = useContext(PortalContext)!;
  const id = useId();
  const [open, setOpen] = useState(false);
  useImperativeHandle(
    ref,
    () => ({
      present: () => setOpen(true),
      dismiss: () => {
        if (open) {
          setOpen(false);
          onDismiss?.();
        }
      },
    }),
    [open, onDismiss],
  );
  useEffect(() => {
    if (open) context.publish(id, children);
    else context.remove(id);
  }, [open, children, context, id]);
  useEffect(() => () => context.remove(id), [context, id]);
  return null;
});
export const BottomSheetScrollView = ScrollView;
export const BottomSheetBackdrop = View;
