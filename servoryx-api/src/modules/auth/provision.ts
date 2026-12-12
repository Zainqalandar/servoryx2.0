import { randomUUID } from 'node:crypto';
import type { Connection } from 'mongoose';
import { z } from 'zod';
import { inTransaction, type Models } from '../../shared/persistence/models';
import { email, name, password } from './contracts';
import { hashPassword } from './password';

export const adminProvisionInput = z.object({
  ADMIN_PROVISION: z.literal('CREATE'),
  ADMIN_EMAIL: email,
  ADMIN_NAME: name,
  ADMIN_PASSWORD: password,
});

export async function provisionAdmin(
  connection: Connection,
  models: Models,
  input: z.infer<typeof adminProvisionInput>,
) {
  const credentialHash = await hashPassword(input.ADMIN_PASSWORD);
  await inTransaction(connection, async session => {
    const admin = await new models.accounts({
      name: input.ADMIN_NAME,
      normalizedEmail: input.ADMIN_EMAIL,
      role: 'ADMIN',
      credentialHash,
    }).save({ session });
    await new models.auditLogs({
      actorId: admin._id,
      targetType: 'ACCOUNT',
      targetId: admin._id,
      action: 'ADMIN_PROVISIONED',
      newState: 'ACTIVE',
      requestId: randomUUID(),
    }).save({ session });
  });
}
