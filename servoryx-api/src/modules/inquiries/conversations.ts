import mongoose, {
  Types,
  type Connection,
  type ClientSession,
  type PipelineStage,
} from 'mongoose';
import { toUtcDate } from '../../shared/contracts';
import { AppError } from '../../shared/errors';
import { cursorPage, encodeCursor, type Cursor } from '../../shared/pagination';
import {
  inTransaction,
  type Models,
  type Records,
} from '../../shared/persistence/models';
import { accessDenied, type Actor } from '../access/policy';
import { publicMedia } from '../discovery/dto';
import { isCompanyDiscoverable } from '../companies/eligibility';
import type { ConversationQuery, InboxQuery, TopicQuery } from './contracts';
import { inquiryDto, messageDto, type Inquiry, type Message } from './dto';

type Id = Types.ObjectId;
type Row = { _id: Id; createdAt: Date };
type Entry = Row & { inquiry: Inquiry; message: Message; unread: number };
type Branch = Records['branches'] & Row;
type Receipt = 'SENT' | 'DELIVERED' | 'SEEN';
export type ReceiptEvent = {
  inquiryId: string;
  messageId: string;
  createdAt: string;
  status: Exclude<Receipt, 'SENT'>;
};
export type ReceiptChange = ReceiptEvent & {
  branchId: string;
  customerId: string;
  readerIsCustomer: boolean;
};
const newest = { createdAt: -1, _id: -1 } as const;
function includesPosition(
  target: Row,
  through: Date | undefined,
  messageId: Id | undefined,
) {
  return (
    !!through &&
    (through > target.createdAt ||
      (+through === +target.createdAt &&
        String(messageId) >= String(target._id)))
  );
}
const position = (row: Row) => ({
  v: 1 as const,
  createdAt: toUtcDate(row.createdAt),
  id: String(row._id),
});
const within = (row: Inquiry) => ({
  companyId: row.companyId,
  businessId: row.businessId,
  branchId: row.branchId,
  customerId: row.customerId,
});
function before(cursor?: Cursor) {
  if (!cursor) return {};
  const createdAt = new Date(cursor.createdAt);
  return {
    $or: [
      { createdAt: { $lt: createdAt } },
      { createdAt, _id: { $lt: new Types.ObjectId(cursor.id) } },
    ],
  };
}
const paging = (page: TopicQuery): PipelineStage.FacetPipelineStage[] => [
  { $match: before(page.cursor) },
  { $sort: newest },
  { $limit: page.limit + 1 },
];

export function conversationService(
  connection: Connection,
  models: Models,
  inboxScope: (
    actor: Actor,
    page: Pick<InboxQuery, 'branchId' | 'businessId'>,
  ) => Promise<object>,
  authorize: (
    actor: Actor,
    id: string,
    mode: 'read',
    session?: ClientSession,
  ) => Promise<Inquiry>,
) {
  // Enrich only the bounded result page. Account photos are private to the account.
  async function present(actor: Actor, rows: Entry[], withReceipts = false) {
    if (!rows.length) return [];
    const customer = actor.role === 'CUSTOMER';
    const topics = rows.map(row => row.inquiry);
    const [companies, branches, businesses, services, links, people, receipts] =
      await Promise.all([
        models.companies
          .find({ _id: { $in: topics.map(t => t.companyId) } })
          .select('active verificationStatus logo name')
          .lean(),
        models.branches
          .find({ _id: { $in: topics.map(t => t.branchId) } })
          .select('active city name')
          .lean(),
        models.businesses
          .find({ _id: { $in: topics.map(t => t.businessId) } })
          .select('active type')
          .lean(),
        models.services
          .find({ _id: { $in: topics.map(t => t.serviceId) } })
          .select('active image')
          .lean(),
        models.branchServices
          .find({ _id: { $in: topics.map(t => t.branchServiceId) } })
          .select('enabled')
          .lean(),
        customer
          ? []
          : models.accounts
              .find({
                _id: {
                  $in: rows.flatMap(r => [
                    r.inquiry.customerId,
                    r.message.senderId,
                  ]),
                },
              })
              .select('name role')
              .lean(),
        withReceipts
          ? models.inquiryReads
              .find({
                inquiryId: { $in: topics.map(t => t._id) },
                accountId: customer
                  ? { $ne: actor._id }
                  : topics[0]!.customerId,
              })
              .select(
                'inquiryId through messageId deliveredThrough deliveredMessageId',
              )
              .lean()
          : [],
      ]);
    const byInquiry = Map.groupBy(receipts, r => String(r.inquiryId));
    return rows.map(({ inquiry: t, message: m, unread }) => {
      const company = companies.find(c => c._id.equals(t.companyId));
      const branch = branches.find(b => b._id.equals(t.branchId));
      const business = businesses.find(b => b._id.equals(t.businessId));
      const service = services.find(s => s._id.equals(t.serviceId));
      const verified = !!company && isCompanyDiscoverable(company);
      const available = !!(
        verified &&
        branch?.active &&
        business?.active &&
        service?.active &&
        links.some(l => l._id.equals(t.branchServiceId) && l.enabled)
      );
      const sender = people.find(p => p._id.equals(m.senderId));
      let receipt: Receipt | null = null;
      if (withReceipts && m.senderId.equals(t.customerId) === customer) {
        const positions = byInquiry.get(String(t._id)) ?? [];
        receipt = positions.some(r =>
          includesPosition(m, r.through, r.messageId),
        )
          ? 'SEEN'
          : positions.some(r =>
              includesPosition(m, r.deliveredThrough, r.deliveredMessageId),
            )
          ? 'DELIVERED'
          : 'SENT';
      }
      return {
        inquiry: inquiryDto(t),
        message: messageDto(m, t),
        unread,
        first: t.firstMessageId?.equals(m._id) ?? false,
        identity: {
          companyName: company?.name ?? t.offeringSnapshot.companyName,
          branchName: branch?.name ?? t.offeringSnapshot.branchName,
          city: branch?.city ?? '',
          businessType: business?.type ?? null,
          verified,
          logo: verified ? publicMedia(company.logo) : null,
          customerName:
            people.find(p => p._id.equals(t.customerId))?.name ?? null,
        },
        staff:
          sender && (sender.role === 'OWNER' || sender.role === 'MANAGER')
            ? { name: sender.name, role: sender.role }
            : null,
        available,
        image: available ? publicMedia(service?.image) : null,
        ...(withReceipts ? { receipt } : {}),
      };
    });
  }

  // Do the scope match BEFORE joining messages. Collapse discussions only after
  // selecting their real latest message, including historical rows without a clock.
  function summary(
    actor: Actor,
    scope: object,
    query?: string,
  ): PipelineStage[] {
    const match = query?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const fields = [
      'offeringSnapshot.companyName',
      'offeringSnapshot.branchName',
      'offeringSnapshot.businessName',
      'offeringSnapshot.serviceName',
      'branch.name',
      'branch.city',
      'company.name',
    ];
    if (actor.role !== 'CUSTOMER') fields.push('person.name');
    const search: PipelineStage[] = !match
      ? []
      : [
          ...[
            ['branches', 'branchId', 'branch'],
            ['companies', 'companyId', 'company'],
            ...(actor.role === 'CUSTOMER'
              ? []
              : [['accounts', 'customerId', 'person']]),
          ].map(([from, localField, as]) => ({
            $lookup: {
              from: from!,
              localField: localField!,
              foreignField: '_id',
              as: as!,
              pipeline: [{ $project: { name: 1, city: 1 } }],
            },
          })),
        ];
    return [
      { $match: scope },
      {
        $lookup: {
          from: 'messages',
          localField: '_id',
          foreignField: 'inquiryId',
          pipeline: [{ $sort: newest }, { $limit: 1 }],
          as: 'latest',
        },
      },
      { $unwind: '$latest' },
      {
        $lookup: {
          from: 'inquiryReads',
          localField: '_id',
          foreignField: 'inquiryId',
          pipeline: [{ $match: { accountId: actor._id } }],
          as: 'seen',
        },
      },
      {
        $lookup: {
          from: 'messages',
          localField: '_id',
          foreignField: 'inquiryId',
          let: {
            stamp: { $ifNull: [{ $first: '$seen.through' }, new Date(0)] },
            last: { $first: '$seen.messageId' },
            customer: '$customerId',
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    actor.role === 'CUSTOMER'
                      ? { $ne: ['$senderId', '$$customer'] }
                      : { $eq: ['$senderId', '$$customer'] },
                    {
                      $or: [
                        { $gt: ['$createdAt', '$$stamp'] },
                        {
                          $and: [
                            { $eq: ['$createdAt', '$$stamp'] },
                            { $gt: ['$_id', '$$last'] },
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            },
            { $count: 'total' },
          ],
          as: 'pending',
        },
      },
      ...search,
      {
        $project: {
          inquiry: '$$ROOT',
          message: '$latest',
          _id: '$latest._id',
          createdAt: '$latest.createdAt',
          unread: { $ifNull: [{ $first: '$pending.total' }, 0] },
          matches: match
            ? {
                $or: fields.map(field => ({
                  $regexMatch: {
                    input: field.includes('Snapshot')
                      ? '$' + field
                      : { $ifNull: [{ $first: '$' + field }, ''] },
                    regex: match,
                    options: 'i',
                  },
                })),
              }
            : { $literal: true },
        },
      },
      {
        $unset: [
          'inquiry.latest',
          'inquiry.pending',
          'inquiry.seen',
          'inquiry.requestFingerprint',
          'inquiry.requestKey',
        ],
      },
    ];
  }

  async function conversations(actor: Actor, page: ConversationQuery) {
    const scope = await inboxScope(actor, page);
    if (page.filter === 'unanswered' && actor.role === 'CUSTOMER')
      throw accessDenied();
    const [result] = await models.inquiries
      .aggregate<{
        items: Entry[];
        totals: { messages: number; chats: number }[];
      }>([
        ...summary(
          actor,
          {
            ...scope,
            ...(page.branchServiceId
              ? { branchServiceId: new Types.ObjectId(page.branchServiceId) }
              : {}),
          },
          page.q,
        ),
        { $sort: newest },
        {
          $group: {
            _id: {
              customer: '$inquiry.customerId',
              branch: '$inquiry.branchId',
            },
            head: { $first: '$$ROOT' },
            unread: { $sum: '$unread' },
            matches: { $max: '$matches' },
          },
        },
        { $match: { matches: true } },
        { $replaceWith: { $mergeObjects: ['$head', { unread: '$unread' }] } },
        {
          $facet: {
            totals: [
              { $match: { unread: { $gt: 0 } } },
              {
                $group: {
                  _id: null,
                  messages: { $sum: '$unread' },
                  chats: { $sum: 1 },
                },
              },
            ],
            items: [
              ...(page.filter === 'all'
                ? []
                : [
                    {
                      $match:
                        page.filter === 'unread'
                          ? { unread: { $gt: 0 } }
                          : {
                              $expr: {
                                $eq: [
                                  '$message.senderId',
                                  '$inquiry.customerId',
                                ],
                              },
                            },
                    },
                  ]),
              ...paging(page),
            ],
          },
        },
      ])
      .allowDiskUse(true);
    const rows = cursorPage(result?.items ?? [], page.limit, position);
    return {
      items: await present(actor, rows.items),
      page: rows.page,
      unreadMessages: result?.totals[0]?.messages ?? 0,
      unreadChats: result?.totals[0]?.chats ?? 0,
    };
  }

  async function branches(actor: Actor, page: InboxQuery) {
    if (actor.role === 'CUSTOMER') throw accessDenied();
    const scope = await inboxScope(actor, page);
    const rows = await models.inquiries.aggregate<
      Branch & {
        business: Records['businesses'];
        company: Records['companies'];
      }
    >([
      { $match: scope },
      { $group: { _id: '$branchId' } },
      {
        $lookup: {
          from: 'branches',
          localField: '_id',
          foreignField: '_id',
          as: 'branch',
        },
      },
      { $unwind: '$branch' },
      { $replaceWith: '$branch' },
      ...paging(page),
      {
        $lookup: {
          from: 'businesses',
          localField: 'businessId',
          foreignField: '_id',
          as: 'business',
        },
      },
      { $unwind: '$business' },
      {
        $lookup: {
          from: 'companies',
          localField: 'companyId',
          foreignField: '_id',
          as: 'company',
        },
      },
      { $unwind: '$company' },
    ]);
    const result = cursorPage(rows, page.limit, position);
    return {
      page: result.page,
      items: result.items.map(row => ({
        id: String(row._id),
        name: row.name,
        city: row.city,
        businessId: String(row.businessId),
        businessType: row.business.type,
        companyName: row.company.name,
        logo: isCompanyDiscoverable(row.company)
          ? publicMedia(row.company.logo)
          : null,
      })),
    };
  }

  async function timeline(
    actor: Actor,
    id: string,
    page: TopicQuery,
    discussions = false,
  ) {
    const anchor = await authorize(actor, id, 'read');
    const rows = await models.inquiries.aggregate<Entry>(
      discussions
        ? [...summary(actor, within(anchor)), ...paging(page)]
        : [
            { $match: within(anchor) },
            {
              $lookup: {
                from: 'messages',
                localField: '_id',
                foreignField: 'inquiryId',
                pipeline: [
                  {
                    $match: {
                      ...before(page.cursor),
                      ...(page.kind ? { kind: page.kind } : {}),
                    },
                  },
                  { $sort: newest },
                  { $limit: page.limit + 1 },
                ],
                as: 'messages',
              },
            },
            { $unwind: '$messages' },
            {
              $project: {
                message: '$messages',
                inquiry: '$$ROOT',
                _id: '$messages._id',
                createdAt: '$messages.createdAt',
                unread: { $literal: 0 },
              },
            },
            { $unset: 'inquiry.messages' },
            { $sort: newest },
            { $limit: page.limit + 1 },
          ],
    );
    const result = cursorPage(rows, page.limit, position);
    const latest = result.items.find(r => r.inquiry._id.equals(anchor._id));
    return {
      page: result.page,
      items: await present(actor, result.items, !discussions && !page.kind),
      syncCursor: latest ? encodeCursor(position(latest)) : null,
    };
  }

  async function markRead(
    actor: Actor,
    id: string,
    messageId: string,
    status: 'DELIVERED' | 'SEEN',
  ): Promise<ReceiptChange | undefined> {
    const save = () =>
      inTransaction(connection, async session => {
        const topic = await authorize(actor, id, 'read', session);
        const key = { accountId: actor._id, inquiryId: topic._id };
        const message = await models.messages
          .findOne({ _id: messageId, inquiryId: topic._id })
          .select('createdAt senderId')
          .session(session);
        if (!message)
          throw new AppError(404, 'NOT_FOUND', 'Message unavailable.');
        const readerIsCustomer = actor.role === 'CUSTOMER';
        const incoming =
          message.senderId.equals(topic.customerId) !== readerIsCustomer;
        if (status === 'DELIVERED' && !incoming)
          throw new AppError(404, 'NOT_FOUND', 'Message unavailable.');
        const read = await models.inquiryReads.findOne(key).session(session);
        if (includesPosition(message, read?.through, read?.messageId)) return;
        const receipt = read ?? new models.inquiryReads(key);
        if (status === 'DELIVERED') {
          if (
            includesPosition(
              message,
              read?.deliveredThrough,
              read?.deliveredMessageId,
            )
          )
            return;
          receipt.deliveredThrough = message.createdAt;
          receipt.deliveredMessageId = message._id;
        } else {
          receipt.through = message.createdAt;
          receipt.messageId = message._id;
        }
        await receipt.save({ session });
        return {
          inquiryId: id,
          messageId: String(message._id),
          createdAt: toUtcDate(message.createdAt),
          status,
          branchId: String(topic.branchId),
          customerId: String(topic.customerId),
          readerIsCustomer,
        };
      });
    try {
      return await save();
    } catch (error) {
      if (
        !(
          error instanceof mongoose.mongo.MongoServerError &&
          error.code === 11000
        )
      )
        throw error;
      return save();
    }
  }
  return { conversations, branches, timeline, markRead };
}
