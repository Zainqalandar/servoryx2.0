/**
 * @format
 */

import 'react-native-gesture-handler';
import { AppRegistry } from 'react-native';
import App from './App';
import { name as appName } from './app.json';
import { configureBackgroundPush } from './src/features/notifications/push';

configureBackgroundPush();
AppRegistry.registerComponent(appName, () => App);
