# P02 — mobile foundation and development gallery

Source implemented on **11 December 2026**. Status:
**IMPLEMENTED_AWAITING_VERIFICATION**. JS checks and interactions are verified;
Android/iOS native compilation and device accessibility/visual checks remain
unverified because of the [P01 host limitations](06-local-setup.md).

## Open the gallery

From `servoryx-mobile`, use the pinned Node/npm runtime and existing lockfile:

```bash
npm ci --no-audit --no-fund
npm start
```

After configuring the full native toolchain, run `npm run android` or, on a Mac
after `bundle install` and `cd ios && bundle exec pod install`, `npm run ios`.
An ordinary development build opens **Servoryx / Design Studio**. It provides:

- A light theme, semantic dark preview, local vector artwork and system typography.
- Editable example fields, required-name validation, password visibility, search,
  multiline notes, service selection and a confirmation sheet that resets only
  those local fields. No request or persistence is simulated.
- Busy/disabled buttons, status badges, filter chips and long-text examples.
- A state selector for loading/skeleton, empty, error/retry, offline, unavailable
  and changed-permission components. Retry/refresh examples identify themselves
  as local UI interactions.
- Customer, Owner, Manager and Admin **layout previews**, with real navigation
  between their respective tabs and an explicit unauthenticated preview notice.

Use the native back button/gesture to return from a layout preview. An open sheet
consumes Android hardware back first; closing/choosing preserves the form values
unless the reset is confirmed. The theme button switches the semantic palette.

## Production boundary and navigation

`AppNavigator` registers the development navigator only under `__DEV__`, using a
conditional require. Gallery data/copy live only in `src/development/`.
Production opens `WelcomeScreen` with Servoryx branding and an honest unavailable
state. It exposes no role selector, private workspace routes, registration button
or fabricated account/statistics. Release-bundle fixture checks are recorded in
[progress](PROGRESS.md).

Typed definitions in `src/app/navigation/types.ts` distinguish Customer and
Company audiences. Company presentation distinguishes Owner, Manager and Admin;
switching role remounts its tab navigator. Customer tabs are Explore/Inquiries/
Account. Owner uses Overview/Workspace/Inquiries/Account; Manager uses Overview/
Assigned/Inquiries/Account; Admin uses Overview/Verification/Reports/More.

These renderers are presentation foundations, not access enforcement. Only the
development preview currently mounts them. P05 must supply session restoration,
authenticated audience/role gating, cache cleanup and authorized deep links
before private routes are mounted in production. P02 adds no API consumer,
session store, tokens, API mocks or contract changes. Domain-specific cards,
upload/chat controls and feature workflows arrive with their owning phases.

## Shared source

| Area | Files / behavior |
| --- | --- |
| Theme | `src/theme/tokens.ts`, `ThemeProvider.tsx`, `useReducedMotion.ts`: semantic palettes, spacing/radius/sizes, native type scale, restrained motion, live OS preference subscription |
| Providers | `src/app/AppProviders.tsx`: GestureHandlerRootView, existing SafeAreaProvider, theme, sheet portal and themed status bar |
| Layout | `Screen`, `KeyboardForm`, `BottomActionBar`, `AppHeader`, `SectionHeader`, `Divider` |
| Controls | `Button`, `IconButton`, `TextField`, `PasswordField`, `TextArea`, `SearchField`, `SelectField`, `FilterChip` |
| Surfaces | `Card`, `StatusBadge` with explicit text and optional verification icon, local `ExpertiseMark` artwork |
| Feedback | `LoadingState`, static `Skeleton`, `EmptyState`, `ErrorState`, `UnavailableState`, `OfflineBanner`, `PermissionChangedState`, dismissible `Toast` |
| Sheets | `SheetProvider`, `Sheet`, `ConfirmSheet`: scrollable/dynamic content, close/back/escape handling, accessibility background isolation, focus support and reduced motion |
| Icons | `src/components/icons.ts`: documented Lucide v1 icon subpath exports; only the selected icons enter the module graph |
| Copy | `src/content/copy.ts` for production/shared copy; `src/development/fixtures.ts` for gallery examples |

Screen gutters adapt between 20/24 units and account for all safe-area edges;
content is constrained to 720 units. Controls use minimum heights (52 for fields/
buttons and 48 for icon/chip/tab actions), unrestricted font scaling and wrapping
labels. The tab bar has no fixed height, so labels can grow. Forms use iOS keyboard
avoidance and the existing Android `adjustResize` configuration. Static skeletons
avoid unnecessary pulsing; native stack/entry/sheet motion respects reduced motion.

Principal semantic text pairs are checked against 4.5:1 and input boundaries
against 3:1. Dark mode is a semantic gallery preview pending real device review;
the default public theme is light.

## Dependency decisions and native configuration

| Dependency | Exact version | Decision |
| --- | --- | --- |
| `@react-navigation/native` | 7.5.3 | Stable navigation line; React/RN peers satisfied |
| `@react-navigation/native-stack` | 7.21.2 | Native stack/back behavior, peer native ^7.5.3 |
| `@react-navigation/bottom-tabs` | 7.22.1 | Typed role tabs, adaptive labelled custom bar |
| `react-native-screens` | 4.31.0 | Fabric support table: RN 0.86+; uses native-stack v7 |
| `react-native-gesture-handler` | 2.33.1 | Retains the 2.x Gesture/TextInput APIs consumed by the selected bottom sheet; no unrelated 3.x API migration |
| `react-native-reanimated` | 4.8.1 | Installed compatibility table explicitly includes RN 0.89 / Worklets 0.14.x; New Architecture only |
| `react-native-worklets` | 0.14.1 | Installed table explicitly includes RN 0.89; satisfies Reanimated peer |
| `@gorhom/bottom-sheet` | 5.2.14 | Peer allows Reanimated 4 and Gesture Handler 2.33.1; portal/keyboard/dynamic sizing |
| `react-native-svg` | 15.16.2 | Native SVG primitives; satisfies Lucide ^15 peer |
| `lucide-react-native` | 1.90.0 | One outline icon family; public `icons/*` exports verified in installed package |
| `@testing-library/react-native` (dev) | 13.3.3 | Compatible with existing Jest 29 and React/renderer 19.3.0; avoids an unnecessary v14 test-renderer migration |

React/RN remain **19.3.0 / 0.89.0**. Safe area **5.11.1** is reused. The unused
`@react-native/new-app-screen` dependency is removed. No existing locked package
version was upgraded. Metadata/peer/source/JS verification is distinct from
native binary compatibility, which remains pending.

- `index.js` initializes Gesture Handler and the root uses GestureHandlerRootView.
- `babel.config.js` places **`react-native-worklets/plugin` last**, following the
  Reanimated 4 Community CLI instructions. No old Reanimated Babel plugin recipe.
- Android `MainActivity.onCreate` installs `RNScreensFragmentFactory` before
  `super.onCreate(savedInstanceState)` for screen restoration.
- Android `enableOnBackInvokedCallback=false` follows current React Navigation 7
  setup guidance. Ordinary hardware/native stack back handling remains; predictive
  back support is **not claimed**. Check actual target-37 device behavior.
- RN CLI config detects Gesture Handler, Reanimated, Safe Area, Screens, SVG and
  Worklets for **both Android and iOS**. CocoaPods autolinking remains the iOS path.
  No permissions, insecure networking flags, Podfile manager changes or package IDs
  were added. Existing iOS 15.1 source minimum remains; resolved Pods still need Mac
  verification and lock generation.

Official references checked before installation:
[React Navigation setup](https://reactnavigation.org/docs/getting-started/),
[Screens Fabric support](https://github.com/software-mansion/react-native-screens),
[Reanimated compatibility](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/),
[Reanimated CLI setup](https://docs.swmansion.com/react-native-reanimated/docs/fundamentals/getting-started/),
[Gesture Handler 2](https://docs.swmansion.com/react-native-gesture-handler/docs/2.x/fundamentals/installation/),
[Bottom Sheet](https://gorhom.dev/react-native-bottom-sheet/),
[Lucide](https://lucide.dev/guide/react-native),
[RNTL 13](https://oss.callstack.com/react-native-testing-library/13.x/docs/start/quick-start).
Exact peer ranges and package exports were also checked from registry/installed
manifests. Native compile/runtime compatibility is not inferred from those alone.

## Verification and remaining platform work

```bash
npm run typecheck
npm run lint
npm test -- --runInBand
```

The meaningful interaction suite uses real controls and React Navigation.
RN/gesture/safe-area native boundaries use their Jest setup; a separate test-only
sheet/portal boundary exercises our selection, cancellation and back logic.
It cannot simulate native dragging, rendering, keyboard geometry or screen readers.
Reanimated/Worklets use the documented Jest resolver; Lucide `.mjs` files are
transformed, without substituting icon components. The Gesture Handler Jest mock
emits an existing DrawerLayoutAndroid deprecation warning; the app does not use a
drawer and no unrelated drawer package was installed to hide the warning.

Before marking P02 complete, finish native toolchain setup and validate:

- Android debug compilation/run and iOS `bundle exec pod install`/Simulator build.
- 320–430 widths, landscape/notches/home indicator, tablet content bounds, large
  text up to the OS accessibility sizes, keyboard focus/scroll/avoidance and RTL
  readiness on real layouts.
- TalkBack/VoiceOver labels, live errors, sheet focus/return focus, hidden background,
  close/back/escape, keyboard interaction and actual gesture animation.
- OS reduced-motion changes, normal native back behavior and tab label wrapping.
- Light/dark visuals on both platforms; capture actual screenshots when a runner is
  available. No screenshots or native platform success are claimed in this phase.

Next requested prompt: **P03 — API foundation and contracts**.
