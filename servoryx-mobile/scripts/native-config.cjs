const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');

const root = path.resolve(__dirname, '..');
const audiences = { customer: 'CUSTOMER', company: 'COMPANY' };
const identifiers = {
  customer: 'com.servoryxmobile.customer',
  company: 'com.servoryxmobile.company',
};
const publicKeys = new Set([
  'API_ORIGIN',
  'APP_LINK_ORIGIN',
  'ANDROID_MAPS_API_KEY',
  'APP_AUDIENCE',
]);
const validOrigin = (value, secure) => {
  try {
    const url = new URL(value);
    return (
      url.origin === value &&
      (url.protocol === 'https:' || (!secure && url.protocol === 'http:'))
    );
  } catch {
    return false;
  }
};
function publicValues(audience, mode, platform, explicit) {
  if (!audiences[audience] || !['debug', 'release'].includes(mode))
    throw new Error('Unknown native configuration.');
  const defaultPath = path.join(root, `.env.${audience}.${mode}`);
  const selected = explicit ? path.resolve(root, explicit) : defaultPath;
  const configured = existsSync(selected);
  if (explicit && !configured)
    throw new Error('The selected public environment file does not exist.');
  const content = configured ? parseEnv(readFileSync(selected, 'utf8')) : {};
  for (const key of Object.keys(content))
    if (!publicKeys.has(key))
      throw new Error(
        'Only supported public mobile values may be included in a native build.',
      );
  if (content.APP_AUDIENCE && content.APP_AUDIENCE !== audiences[audience])
    throw new Error(
      'APP_AUDIENCE differs from the native application identity.',
    );
  const api =
    content.API_ORIGIN ??
    (mode === 'debug'
      ? platform === 'android'
        ? 'http://10.0.2.2:3000'
        : 'http://127.0.0.1:3000'
      : '');
  if (api && !validOrigin(api, mode === 'release'))
    throw new Error(
      'API_ORIGIN must be a canonical origin and release requires HTTPS.',
    );
  const links = content.APP_LINK_ORIGIN ?? '';
  if (
    links &&
    (!validOrigin(links, true) ||
      !/^https:\/\/[a-z\d-]+(?:\.[a-z\d-]+)+$/.test(links))
  )
    throw new Error(
      'APP_LINK_ORIGIN must be a canonical HTTPS domain without a port.',
    );
  const maps = content.ANDROID_MAPS_API_KEY ?? '';
  if (maps && !/^[A-Za-z0-9_-]{15,100}$/.test(maps))
    throw new Error('ANDROID_MAPS_API_KEY has an invalid format.');
  return {
    APP_AUDIENCE: audiences[audience],
    API_ORIGIN: api,
    APP_LINK_ORIGIN: links,
    ANDROID_MAPS_API_KEY: maps,
  };
}
function androidFirebase(audience, mode) {
  const file = path.join(
    root,
    'android',
    'app',
    'src',
    audience + (mode === 'debug' ? 'Debug' : 'Release'),
    'google-services.json',
  );
  if (!existsSync(file)) return {};
  const config = JSON.parse(readFileSync(file, 'utf8'));
  const expected = identifiers[audience] + (mode === 'debug' ? '.debug' : '');
  const clients = config.client?.filter(
    record =>
      record.client_info?.android_client_info?.package_name === expected,
  );
  if (!clients || clients.length !== 1)
    throw new Error(
      'Android Firebase file must contain exactly one matching app registration.',
    );
  const client = clients[0];
  const required = {
    google_app_id: client.client_info.mobilesdk_app_id,
    gcm_defaultSenderId: config.project_info?.project_number,
    project_id: config.project_info?.project_id,
    google_api_key: client.api_key?.[0]?.current_key,
  };
  if (
    Object.values(required).some(
      value => typeof value !== 'string' || !/^[A-Za-z0-9:_-]+$/.test(value),
    )
  )
    throw new Error(
      'The selected Android Firebase registration is incomplete.',
    );
  return required;
}

if (require.main === module) {
  try {
    const [platform, audience, mode, explicit] = process.argv.slice(2);
    const values = publicValues(
      audience,
      mode,
      platform,
      explicit || undefined,
    );
    if (platform === 'android')
      process.stdout.write(
        JSON.stringify({ values, firebase: androidFirebase(audience, mode) }),
      );
    else if (platform === 'ios') {
      if (!values.API_ORIGIN)
        throw new Error(
          'Supply an HTTPS API_ORIGIN in the selected release environment file.',
        );
      process.stdout.write(
        Object.entries(values)
          .map(([key, value]) => `${key}=${value}\n`)
          .join(''),
      );
    } else {
      throw new Error('Unknown native platform.');
    }
  } catch (error) {
    // Never echo the native input file or parse errors containing input.
    console.error(
      error instanceof SyntaxError
        ? 'The native configuration file is not valid.'
        : error.message,
    );
    process.exitCode = 1;
  }
}
module.exports = { root, identifiers, publicValues, androidFirebase };
