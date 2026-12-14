const { spawnSync } = require('node:child_process');
const { existsSync, mkdirSync } = require('node:fs');
const path = require('node:path');
const { root, identifiers, publicValues } = require('./native-config.cjs');

function run(command, args, cwd = root) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (result.error) throw new Error(`Could not run ${command}.`);
  if (result.status !== 0) process.exit(result.status ?? 1);
}

try {
  const [platform, audience, action, ...extra] = process.argv.slice(2);
  if (
    !identifiers[audience] ||
    !['android', 'ios'].includes(platform) ||
    !['run', 'release'].includes(action)
  )
    throw new Error('Select android/ios, customer/company and run/release.');
  const brand = audience[0].toUpperCase() + audience.slice(1);
  const nativeCli = path.join(root, 'node_modules/react-native/cli.js');
  if (platform === 'android') {
    if (action === 'run')
      run(process.execPath, [
        nativeCli,
        'run-android',
        '--mode',
        audience + 'Debug',
        '--appId',
        identifiers[audience] + '.debug',
        ...extra,
      ]);
    else
      run(
        process.platform === 'win32' ? 'gradlew.bat' : './gradlew',
        [`:app:bundle${brand}Release`, ...extra],
        path.join(root, 'android'),
      );
  } else {
    if (process.platform !== 'darwin')
      throw new Error('iOS requires macOS and Xcode.');
    if (action === 'run')
      run(process.execPath, [
        nativeCli,
        'run-ios',
        '--scheme',
        'Servoryx' + brand,
        '--mode',
        'Debug' + brand,
        ...extra,
      ]);
    else {
      const values = publicValues(audience, 'release', 'ios');
      if (!values.API_ORIGIN)
        throw new Error('Supply the release file with an HTTPS API_ORIGIN.');
      const team = process.env.SERVORYX_APPLE_TEAM_ID;
      const profile = process.env.SERVORYX_IOS_PROFILE;
      if (!team || !/^[A-Z0-9]{10}$/.test(team) || !profile)
        throw new Error(
          'Supply SERVORYX_APPLE_TEAM_ID and the installed audience distribution profile name in SERVORYX_IOS_PROFILE.',
        );
      const config = 'Release' + brand;
      const firebase = existsSync(
        path.join(root, 'ios', 'Firebase', config, 'GoogleService-Info.plist'),
      );
      const links = values.APP_LINK_ORIGIN;
      const entitlements = firebase
        ? links
          ? 'PushAndLinks'
          : 'Push'
        : links
        ? 'Links'
        : '';
      const output = path.join(root, 'ios', 'build', 'archives');
      mkdirSync(output, { recursive: true });
      const buildNumber = process.env.SERVORYX_BUILD_NUMBER ?? '1';
      const version = process.env.SERVORYX_VERSION ?? '1.0';
      if (
        !/^[1-9]\d{0,8}$/.test(buildNumber) ||
        !/^\d+(\.\d+){1,2}$/.test(version)
      )
        throw new Error('Use a numeric build number and version.');
      run(
        'xcodebuild',
        [
          '-workspace',
          'ServoryxMobile.xcworkspace',
          '-scheme',
          'Servoryx' + brand,
          '-configuration',
          config,
          '-destination',
          'generic/platform=iOS',
          '-archivePath',
          path.join(
            output,
            `Servoryx${brand}-${version}-${buildNumber}.xcarchive`,
          ),
          'archive',
          `DEVELOPMENT_TEAM=${team}`,
          'CODE_SIGN_STYLE=Manual',
          'CODE_SIGN_IDENTITY=Apple Distribution',
          `PROVISIONING_PROFILE_SPECIFIER=${profile}`,
          `CURRENT_PROJECT_VERSION=${buildNumber}`,
          `MARKETING_VERSION=${version}`,
          ...(entitlements
            ? [
                `CODE_SIGN_ENTITLEMENTS=ServoryxMobile/${entitlements}.entitlements`,
              ]
            : []),
          ...(links ? [`SERVORYX_LINK_DOMAIN=${new URL(links).hostname}`] : []),
        ],
        path.join(root, 'ios'),
      );
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
