import type { Logger } from 'pino';
import type { Models } from '../../shared/persistence/models';
import type { viewTypes } from '../engagement/schemas';

export type RecordView = (
  type: (typeof viewTypes)[number],
  subjectId: string,
) => Promise<void>;

export function createActivityRecorder(
  models: Models,
  logger: Logger,
): RecordView {
  return async (type, subjectId) => {
    try {
      await models.activityEvents.create({ type, subjectId });
    } catch {
      // A public profile remains usable during a telemetry write failure.
      logger.warn(
        { event: 'activity_view_write_failed', type },
        'Could not record profile view',
      );
    }
  };
}
