function match(
  value: string | null | undefined,
  prefix: string,
  suffix: RegExp,
) {
  if (!value || !prefix || !value.startsWith(prefix)) return null;
  const tail = value.slice(prefix.length);
  const result = suffix.exec(tail);
  return result?.[0] === tail ? tail : null;
}

export function managerToken(
  value: string | null | undefined,
  linkOrigin: string,
) {
  const fragment = /^#token=[A-Za-z0-9_-]{43}$/;
  const token =
    match(value, 'servoryx-company://manager-invite', fragment) ??
    (linkOrigin
      ? match(value, linkOrigin + '/company/manager-invite', fragment)
      : null);
  return token?.slice('#token='.length) ?? null;
}

export function customerBranch(
  value: string | null | undefined,
  linkOrigin: string,
) {
  const id = /^[a-f0-9]{24}$/;
  return (
    match(value, 'servoryx-customer://branch/', id) ??
    (linkOrigin ? match(value, linkOrigin + '/customer/branch/', id) : null)
  );
}
