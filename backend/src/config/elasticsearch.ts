import { Client } from '@elastic/elasticsearch';
import { env } from './env';

let esClient: Client | null = null;

export function getEsClient(): Client {
  if (!esClient) {
    esClient = new Client({ node: env.ELASTICSEARCH_URL });
  }
  return esClient;
}

export async function connectElasticsearch(): Promise<void> {
  const client = getEsClient();
  try {
    await client.cluster.health({ wait_for_status: 'yellow', timeout: '10s' });
    await ensureEmailIndex(client);
    console.log('[Elasticsearch] Connected and index ready');
  } catch (err) {
    console.warn(
      '[Elasticsearch] Could not connect - search will be degraded:',
      (err as Error).message
    );
  }
}

async function ensureEmailIndex(client: Client): Promise<void> {
  const indexName = 'emails';
  const exists = await client.indices.exists({ index: indexName });
  if (!exists) {
    await client.indices.create({
      index: indexName,
      mappings: {
        properties: {
          id: { type: 'keyword' },
          userId: { type: 'keyword' },
          senderId: { type: 'keyword' },
          recipient: { type: 'text', fields: { keyword: { type: 'keyword' } } },
          subject: { type: 'text' },
          body: { type: 'text' },
          status: { type: 'keyword' },
          scheduledAt: { type: 'date' },
          sentAt: { type: 'date' },
          createdAt: { type: 'date' },
        },
      },
    });
    console.log('[Elasticsearch] Created emails index');
  }
}

export async function closeElasticsearch(): Promise<void> {
  if (esClient) {
    await esClient.close();
    esClient = null;
  }
}
