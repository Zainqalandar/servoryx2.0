import React from 'react';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import {
  CompanyNavigator,
  CustomerNavigator,
} from '../app/navigation/ShellNavigators';
import type { AudiencePreview } from '../app/navigation/types';
import { AppText } from '../components/AppText';
import { useAppTheme } from '../theme/ThemeProvider';
import { useReducedMotion } from '../theme/useReducedMotion';
import { GalleryScreen } from './GalleryScreen';
import { galleryCopy, rolePreviews } from './fixtures';

export type DevelopmentStack = { Gallery: undefined; Preview: AudiencePreview };
const Stack = createNativeStackNavigator<DevelopmentStack>();

function GalleryRoute({
  navigation,
}: NativeStackScreenProps<DevelopmentStack, 'Gallery'>) {
  return (
    <GalleryScreen
      onPreview={target => navigation.navigate('Preview', target)}
    />
  );
}
function PreviewRoute({
  route,
}: NativeStackScreenProps<DevelopmentStack, 'Preview'>) {
  const { colors, space } = useAppTheme();
  return (
    <View style={styles.flex}>
      <View style={{ backgroundColor: colors.warningSoft, padding: space[12] }}>
        <AppText variant="meta" color="warningInk">
          {galleryCopy.previewNotice}
        </AppText>
      </View>
      {route.params.audience === 'CUSTOMER' ? (
        <CustomerNavigator />
      ) : (
        <CompanyNavigator role={route.params.role} />
      )}
    </View>
  );
}

export function DevelopmentNavigator() {
  const reduced = useReducedMotion();
  if (!__DEV__) return null;
  return (
    <Stack.Navigator
      screenOptions={{
        animation: reduced ? 'none' : 'default',
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen
        name="Gallery"
        component={GalleryRoute}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Preview"
        component={PreviewRoute}
        options={({ route }) => ({
          title: `${
            rolePreviews.find(item => item.target.role === route.params.role)
              ?.label ?? ''
          } preview`,
        })}
      />
    </Stack.Navigator>
  );
}
const styles = StyleSheet.create({ flex: { flex: 1 } });
