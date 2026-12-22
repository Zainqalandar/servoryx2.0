import type { Types } from 'mongoose';
import { toUtcDate } from '../../shared/contracts';
import type { Records } from '../../shared/persistence/models';
import { moneyDto } from '../../shared/persistence/values';

export type Inquiry = Records['inquiries'] & { _id: Types.ObjectId };
export type Message = Records['messages'] & { _id: Types.ObjectId };
export type SavedMessageDto = ReturnType<typeof messageDto>;

export function inquiryDto(inquiry: Inquiry) {
  const snapshot = inquiry.offeringSnapshot;
  return {
    id: String(inquiry._id),
    customerId: String(inquiry.customerId),
    companyId: String(inquiry.companyId),
    businessId: String(inquiry.businessId),
    branchId: String(inquiry.branchId),
    serviceId: String(inquiry.serviceId),
    branchServiceId: String(inquiry.branchServiceId),
    offering: {
      companyName: snapshot.companyName,
      businessName: snapshot.businessName,
      branchName: snapshot.branchName,
      serviceName: snapshot.serviceName,
      price: moneyDto(snapshot.price),
    },
    createdAt: toUtcDate(inquiry.createdAt),
  };
}

export function messageDto(message: Message, inquiry: Inquiry) {
  return {
    id: String(message._id),
    inquiryId: String(message.inquiryId),
    senderId: String(message.senderId),
    senderSide: message.senderId.equals(inquiry.customerId)
      ? ('CUSTOMER' as const)
      : ('COMPANY' as const),
    kind: message.kind,
    ...(message.voice
      ? {
          voice: {
            durationMs: message.voice.durationMs,
            waveform: [...message.voice.waveform],
          },
        }
      : {}),
    body: message.body ?? null,
    attachments: message.attachments.map(ref => ({
      assetId: ref.assetId,
      resourceType: ref.resourceType,
      visibility: ref.visibility,
    })),
    quotation: message.quotation
      ? {
          price: moneyDto(message.quotation.price),
          estimateText: message.quotation.estimateText,
          validityNote: message.quotation.validityNote ?? null,
        }
      : null,
    createdAt: toUtcDate(message.createdAt),
  };
}
