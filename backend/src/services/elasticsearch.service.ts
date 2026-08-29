import { getEsClient } from '../config/elasticsearch';

export interface EmailDocument {
  id: string;
  userId: string;
  senderId: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  scheduledAt: string;
  sentAt?: string;
  createdAt: string;
}

const INDEX = 'emails';

export async function indexEmail(doc: EmailDocument): Promise<void> {
  try {
    const client = getEsClient();
    await client.index({
      index: INDEX,
      id: doc.id,
      document: doc,
    });
  } catch (err) {
    // Non-fatal: Elasticsearch failure must never affect email scheduling
    console.error('[Elasticsearch] Failed to index email:', (err as Error).message);
  }
}

export async function searchEmails(
  userId: string,
  query: string,
  page: number = 1,
  limit: number = 20
): Promise<{ hits: EmailDocument[]; total: number }> {
  const client = getEsClient();
  const from = (page - 1) * limit;

  const result = await client.search<EmailDocument>({
    index: INDEX,
    from,
    size: limit,
    query: {
      bool: {
        must: [
          { term: { userId } },
          {
            multi_match: {
              query,
              fields: ['recipient', 'subject', 'body'],
              type: 'best_fields',
              fuzziness: 'AUTO',
            },
          },
        ],
      },
    },
    sort: [{ scheduledAt: { order: 'desc' } }],
  });

  const hits = result.hits.hits
    .map((h) => h._source)
    .filter((s): s is EmailDocument => s !== undefined);

  const total =
    typeof result.hits.total === 'number'
      ? result.hits.total
      : (result.hits.total?.value ?? 0);

  return { hits, total };
}
