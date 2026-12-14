import { customerBranch, managerToken } from '../src/config/audienceLinks';

const branch = 'b'.repeat(24);
const token = 'A'.repeat(43);
const origin = 'https://api.example.com';

test('a Customer branch link accepts only the native scheme or the configured HTTPS origin', () => {
  expect(customerBranch('servoryx-customer://branch/' + branch, '')).toBe(
    branch,
  );
  expect(customerBranch(origin + '/customer/branch/' + branch, origin)).toBe(
    branch,
  );
  for (const bad of [
    'https://api.example.com.evil/customer/branch/' + branch,
    origin + '/customer/branch/' + branch + '?next=anything',
    origin + '/customer/branch/' + branch + '#extra',
    'servoryx-company://manager-invite#token=' + token,
    'servoryx-customer://branch/' + branch + '\n',
  ])
    expect(customerBranch(bad, origin)).toBeNull();
});

test('an invitation accepts only the exact Company path and a fragment credential', () => {
  expect(
    managerToken('servoryx-company://manager-invite#token=' + token, ''),
  ).toBe(token);
  expect(
    managerToken(origin + '/company/manager-invite#token=' + token, origin),
  ).toBe(token);
  for (const bad of [
    origin + '/company/manager-invite?token=' + token,
    origin + '/company/manager-invite#token=' + token + '&extra=1',
    'https://api.example.com.evil/company/manager-invite#token=' + token,
    'servoryx-customer://branch/' + branch,
    origin + '/company/manager-invite#token=' + token + '\n',
  ])
    expect(managerToken(bad, origin)).toBeNull();
});
