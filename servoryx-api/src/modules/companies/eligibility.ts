export const discoverableCompany = {
  verificationStatus: 'VERIFIED',
  active: true,
} as const;

export function isCompanyDiscoverable(company: {
  active?: unknown;
  verificationStatus?: unknown;
}): boolean {
  return company.active === true && company.verificationStatus === 'VERIFIED';
}
