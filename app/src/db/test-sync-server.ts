// Test support: the server's merge rules over an in-memory store, as the
// transport for two phones on the real SQLite adapters. The Worker itself is
// exercised by backend/test/sync-client.spec.ts.
import {
  mergeChange,
  PROTOCOL_VERSION,
  type ChangeRow,
  type PullRequest,
  type PushRequest,
  type StoredRow,
  type SyncTransport,
} from '@shotledger/shared';

/** The server's merge rules over an in-memory store (the Worker runs the same rules in SQL). */
export function memoryServer(): SyncTransport & {
  rows: Map<string, StoredRow>;
  seed(tableName: StoredRow['tableName'], payload: Record<string, unknown>): void;
} {
  const stored = new Map<string, StoredRow>();
  let seq = 0;
  return {
    rows: stored,
    seed(tableName, payload) {
      seq += 1;
      const rowId = payload.id as string;
      stored.set(`${tableName}:${rowId}`, {
        tableName,
        rowId,
        seq,
        payload,
        updatedAt: payload.updated_at as string,
        deletedAt: null,
      });
    },
    async push(request: PushRequest) {
      return {
        protocolVersion: PROTOCOL_VERSION,
        acks: request.changes.map((change) => {
          const key = `${change.tableName}:${change.rowId}`;
          const result = mergeChange(stored.get(key), change, seq + 1);
          if (result.status === 'rejected') {
            return {
              clientChangeId: change.clientChangeId,
              status: 'rejected' as const,
              reason: result.reason,
              arrival: 1,
            };
          }
          seq += 1;
          stored.set(key, result.row);
          return {
            clientChangeId: change.clientChangeId,
            status: 'applied' as const,
            seq,
            arrival: 1,
          };
        }),
      };
    },
    async pull(request: PullRequest) {
      const changes: ChangeRow[] = [...stored.values()]
        .filter((row) =>
          request.tables.some((t) => t.tableName === row.tableName && row.seq > t.cursor),
        )
        .sort((a, b) => a.seq - b.seq)
        .map((row) => ({ ...row, arrival: 1 }));
      return {
        protocolVersion: PROTOCOL_VERSION,
        changes,
        refusals: [],
        nextCursors: request.tables.map(({ tableName, cursor }) => ({
          tableName,
          cursor: Math.max(
            cursor,
            ...changes.filter((c) => c.tableName === tableName).map((c) => c.seq),
          ),
          hasMore: false,
        })),
      };
    },
  };
}
