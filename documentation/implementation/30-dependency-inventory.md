# Dependency inventory

Recorded for P24 on 14 December 2026. Versions were read from successful `npm ls --depth=0 --json` runs on this checkout and matched to each installed top-level package. Use the project lockfiles for transitive versions.

| Toolchain | Verified or configured version |
| --- | --- |
| Shared JS tooling | Node 26.15.0 / npm 11.21.3 |
| API database development and tests | MongoDB 8.2.11 replica set, port 27018 for owned development |
| Android | OpenJDK 17.0.21.1, Gradle wrapper 9.4.1, AGP 9.2.1, Kotlin 2.3.21, SDK android-37.0 rev. 2, Build Tools 37.0.0, NDK 28.2.13676358, CMake 3.22.1, min API 24 in source |
| iOS | iOS target 15.1, RN Xcode minimum 16.1. CocoaPods from the Gemfile and Podfile; resolved gems/pods and native toolchain remain unverified. |
| Local container smoke | Docker 29.10.1, Docker Compose 5.8.1, Caddy 2.11.2-alpine, Node 26.15.0-bookworm-slim |
| Native push SDK selections | Firebase Android BoM 35.2.0 and Apple SDK 13.1.1 per the locked RNFirebase integration; native iOS resolution and live deliveries pending. |

## API

| Package | Version | Use |
| --- | --- | --- |
| `@apidevtools/swagger-parser` | 13.1.0 | Development |
| `@types/cors` | 2.8.19 | Development |
| `@types/express` | 5.0.6 | Development |
| `@types/jsonwebtoken` | 9.0.10 | Development |
| `@types/multer` | 2.3.0 | Development |
| `@types/node` | 26.6.12 | Development |
| `@types/pdfkit` | 0.17.7 | Development |
| `@types/supertest` | 7.2.1 | Development |
| `@types/swagger-ui-express` | 4.1.8 | Development |
| `bcryptjs` | 3.0.3 | Runtime |
| `cloudinary` | 2.11.0 | Runtime |
| `cors` | 2.8.6 | Runtime |
| `dotenv` | 18.0.10 | Runtime |
| `express` | 5.3.0 | Runtime |
| `express-rate-limit` | 8.7.6 | Runtime |
| `firebase-admin` | 13.10.0 | Runtime |
| `helmet` | 8.3.1 | Runtime |
| `jsonwebtoken` | 9.0.3 | Runtime |
| `mongodb-memory-server` | 11.5.0 | Development |
| `mongoose` | 9.13.4 | Runtime |
| `multer` | 2.5.0 | Runtime |
| `pdf-lib` | 1.17.1 | Runtime |
| `pdfkit` | 0.20.2 | Runtime |
| `pino` | 10.4.0 | Runtime |
| `pino-http` | 11.0.0 | Runtime |
| `sharp` | 0.35.6 | Runtime |
| `socket.io` | 4.8.4 | Runtime |
| `socket.io-client` | 4.8.4 | Development |
| `supertest` | 7.3.2 | Development |
| `swagger-ui-express` | 5.0.1 | Runtime |
| `tsx` | 4.23.15 | Development |
| `typescript` | 5.9.3 | Development |
| `zod` | 4.6.7 | Runtime |

## Mobile

| Package | Version | Use |
| --- | --- | --- |
| `@babel/core` | 7.29.17 | Development |
| `@babel/plugin-transform-export-namespace-from` | 7.29.17 | Development |
| `@babel/preset-env` | 7.29.17 | Development |
| `@babel/runtime` | 7.29.17 | Development |
| `@gorhom/bottom-sheet` | 5.2.14 | Runtime |
| `@hookform/resolvers` | 5.4.0 | Runtime |
| `@react-native-async-storage/async-storage` | 2.2.0 | Runtime |
| `@react-native-community/cli` | 21.1.2 | Development |
| `@react-native-community/geolocation` | 3.4.0 | Runtime |
| `@react-native-community/netinfo` | 12.0.1 | Runtime |
| `@react-native-documents/picker` | 12.1.0 | Runtime |
| `@react-native-firebase/app` | 27.2.0 | Runtime |
| `@react-native-firebase/messaging` | 27.2.0 | Runtime |
| `@react-native/babel-preset` | 0.89.0 | Development |
| `@react-native/community-cli-plugin` | 0.89.0 | Development |
| `@react-native/eslint-config` | 0.89.0 | Development |
| `@react-native/jest-preset` | 0.89.0 | Development |
| `@react-native/metro-config` | 0.89.0 | Development |
| `@react-native/typescript-config` | 0.89.0 | Development |
| `@react-navigation/bottom-tabs` | 7.22.1 | Runtime |
| `@react-navigation/native` | 7.5.3 | Runtime |
| `@react-navigation/native-stack` | 7.21.2 | Runtime |
| `@tanstack/react-query` | 5.108.7 | Runtime |
| `@testing-library/react-native` | 13.3.3 | Development |
| `@types/jest` | 29.5.14 | Development |
| `@types/react` | 19.3.3 | Development |
| `@types/react-test-renderer` | 19.3.1 | Development |
| `axios` | 1.22.0 | Runtime |
| `eslint` | 8.57.1 | Development |
| `jest` | 29.7.0 | Development |
| `lucide-react-native` | 1.90.0 | Runtime |
| `prettier` | 2.8.8 | Development |
| `react` | 19.3.0 | Runtime |
| `react-hook-form` | 7.93.0 | Runtime |
| `react-native` | 0.89.0 | Runtime |
| `react-native-config` | 1.7.2 | Runtime |
| `react-native-gesture-handler` | 2.33.1 | Runtime |
| `react-native-image-picker` | 8.3.0 | Runtime |
| `react-native-keychain` | 11.0.0 | Runtime |
| `react-native-maps` | 1.29.11 | Runtime |
| `react-native-reanimated` | 4.8.1 | Runtime |
| `react-native-safe-area-context` | 5.11.1 | Runtime |
| `react-native-screens` | 4.31.0 | Runtime |
| `react-native-svg` | 15.16.2 | Runtime |
| `react-native-worklets` | 0.14.1 | Runtime |
| `react-test-renderer` | 19.3.0 | Development |
| `socket.io-client` | 4.8.4 | Runtime |
| `typescript` | 6.0.3 | Development |
| `zod` | 4.6.7 | Runtime |
| `zustand` | 5.1.0 | Runtime |
