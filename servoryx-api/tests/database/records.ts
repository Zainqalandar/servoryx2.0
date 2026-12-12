import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import type { Models } from '../../src/shared/persistence/models';

export const fingerprint = 'a'.repeat(64);
export const hours = (): {
  weekday: number;
  intervals: { open: string; close: string; overnight: boolean }[];
}[] => Array.from({ length: 7 }, (_, weekday) => ({ weekday, intervals: [] }));
export async function graph(models: Models) {
  const suffix = randomUUID();
  const identity = (role: 'OWNER' | 'CUSTOMER' | 'MANAGER' | 'ADMIN') =>
    models.accounts.create({
      name: 'Fixture identity',
      normalizedEmail: `${role.toLowerCase()}-${suffix}@example.test`,
      role,
      credentialHash: 'fixture-only-credential-hash',
    });
  const owner = await identity('OWNER');
  const customer = await identity('CUSTOMER');
  const manager = await identity('MANAGER');
  const admin = await identity('ADMIN');
  const company = await models.companies.create({
    ownerId: owner._id,
    name: 'Fixture company',
    description: 'Isolated test company',
    contactEmail: 'fixture@example.test',
    contactPhone: '000',
    address: 'Test address',
  });
  company.verificationStatus = 'PENDING_REVIEW';
  await company.save();
  company.verificationStatus = 'VERIFIED';
  await company.save();
  const business = await models.businesses.create({
    companyId: company._id,
    type: 'PLUMBING',
    name: 'Fixture business',
    description: 'Test business',
  });
  const branchInput = {
    businessId: business._id,
    name: 'Fixture branch',
    address: 'Test address',
    contactPhone: '000',
    countryCode: 'PK',
    city: ' Karachi ',
    serviceAreas: ['Central'],
    location: { latitude: 24.86, longitude: 67.01 },
    timezone: 'Asia/Karachi',
    priceCurrencyCode: 'PKR' as const,
    workingHours: hours(),
  };
  const branch = await models.branches.create(branchInput);
  const asset = await models.mediaAssets.create({
    assetId: randomUUID(),
    resourceType: 'image',
    visibility: 'PUBLIC',
    uploaderId: owner._id,
    companyId: company._id,
    purpose: 'SERVICE_IMAGE',
    mimeType: 'image/jpeg',
    bytes: 100,
  });
  const image = {
    assetId: asset.assetId,
    resourceType: 'image' as const,
    visibility: 'PUBLIC' as const,
  };
  const service = await models.services.create({
    businessId: business._id,
    name: 'Fixture service',
    description: 'Test service',
    image,
    basePrice: {
      amount: Types.Decimal128.fromString('100.00'),
      currencyCode: 'PKR',
    },
  });
  const offering = await models.branchServices.create({
    branchId: branch._id,
    serviceId: service._id,
  });
  const inquiryInput = () => ({
    customerId: customer._id,
    branchServiceId: offering._id,
    requestKey: randomUUID(),
    requestFingerprint: fingerprint,
  });
  return {
    owner,
    customer,
    manager,
    admin,
    company,
    business,
    branch,
    branchInput,
    asset,
    image,
    service,
    offering,
    inquiryInput,
  };
}
