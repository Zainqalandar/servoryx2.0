const { mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');

function fingerprints(value) {
  const entries =
    value
      ?.split(',')
      .map(item => item.trim().toUpperCase())
      .filter(Boolean) ?? [];
  if (
    !entries.length ||
    entries.some(item => !/^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(item))
  )
    throw new Error(
      'Supply comma-separated SHA-256 signing fingerprints for both Android apps.',
    );
  return [...new Set(entries)];
}
function associations({ customer, company, appleTeam }) {
  if (!/^[A-Z0-9]{10}$/.test(appleTeam ?? ''))
    throw new Error(
      'Supply the Apple Team ID or App ID prefix for the two release bundles.',
    );
  const apps = [
    {
      id: 'com.servoryxmobile.customer',
      certs: fingerprints(customer),
      path: '/customer/branch/*',
    },
    {
      id: 'com.servoryxmobile.company',
      certs: fingerprints(company),
      path: '/company/manager-invite',
    },
  ];
  return {
    android: apps.map(app => ({
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: app.id,
        sha256_cert_fingerprints: app.certs,
      },
    })),
    ios: {
      applinks: {
        details: apps.map(app => ({
          appIDs: [`${appleTeam}.${app.id}`],
          components: [{ '/': app.path }],
        })),
      },
    },
  };
}
if (require.main === module) {
  try {
    const result = associations({
      customer: process.env.SERVORYX_CUSTOMER_CERT_SHA256,
      company: process.env.SERVORYX_COMPANY_CERT_SHA256,
      appleTeam: process.env.SERVORYX_APPLE_TEAM_ID,
    });
    const output = path.resolve(
      process.argv[2] ?? path.join(__dirname, 'build/mobile-links'),
    );
    mkdirSync(output, { recursive: true });
    for (const [file, data] of [
      ['assetlinks.json', result.android],
      ['apple-app-site-association', result.ios],
    ])
      writeFileSync(
        path.join(output, file),
        JSON.stringify(data, null, 2) + '\n',
      );
    console.log('Prepared both association files.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { associations };
