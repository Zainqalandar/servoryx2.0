# Servoryx mobile rules

The root `AGENTS.md` also applies. Design source: `documentation/implementation/03-mobile-design.md` from the repository root.

- Keep the existing React Native CLI app and its Android/iOS projects. Preserve the current React/React Native pairing unless a verified compatibility issue requires a documented change.
- Use `src/app/` for providers and navigators, `src/features/` for role/domain screens, `src/components/` for reusable UI, `src/theme/` for tokens, `src/services/` for API/socket/storage, and `src/config/` for public build configuration.
- Design new and changed screens and states in Pen.dev under `documentation/design/` before implementing them. Review the editable frames, reuse the shared tokens and compare the running native UI with the canvas.
- One shared codebase produces Customer and Company apps; Company includes Owner, Manager and authorized Admin navigation. Build audiences filter routes and registration options; the server enforces actual roles.
- Use typed React Navigation parameters and reusable primitives built with React Native styles. Do not introduce web CSS, DOM elements, Expo Router, a second navigation system or an unrelated component kit.
- Create a component gallery before feature screens. Do not copy the report's wireframes as final styling; preserve their business interactions and improve their visual execution.
- All colors, spacing, typography, radii and motion timings come from tokens. Use Lucide consistently and accessible text labels for icon actions.
- Large text must wrap. Long lists use virtualization and stable keys. Form errors identify their field, and request progress prevents unintended resubmission.
- API calls belong in typed services/query hooks. Screens do not assemble URLs, implement token refresh independently or encode authorization rules as their only protection.
- Keep tokens in Keychain/Keystore via the selected secure-storage adapter. AsyncStorage may hold non-sensitive preferences only; do not persist private query caches by default.
- Keep a stable request key through a retry. Optimistic messages are clearly pending until the server confirms them; deduplicate incoming events by persisted message ID.
- On logout, account/scope change or revoked grants, clear private cached records, cancel queries and uploads as appropriate, leave rooms and disconnect/re-authorize sockets.
- Native dependencies require installation, native configuration and platform checks in the same phase. Preserve the existing CocoaPods setup unless actual project evidence supports a change.
- Use Android runtime permissions and iOS usage descriptions for the implemented action only. Never enable global insecure networking to make local development work.
- Test meaningful component interactions with React Native Testing Library. Record Android and iOS device/build checks separately, including checks unavailable on Linux.
