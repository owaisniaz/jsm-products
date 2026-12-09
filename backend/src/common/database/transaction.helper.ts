import type { ClientSession, Connection } from 'mongoose';

function isUnsupportedTransactionError(error: unknown): boolean {
  const visited = new Set<object>();
  let current = error;

  while (typeof current === 'object' && current !== null && !visited.has(current)) {
    visited.add(current);
    const candidate = current as Record<string, unknown>;
    const message = typeof candidate.message === 'string'
      ? candidate.message.toLowerCase()
      : '';

    if (
      (candidate.code === 20 && candidate.codeName === 'IllegalOperation') ||
      message.includes('transaction numbers are only allowed') ||
      message.includes('does not support retryable writes')
    ) {
      return true;
    }

    current = candidate.cause;
  }

  return false;
}

export async function runInTransaction<T>(
  connection: Connection,
  work: (session?: ClientSession) => Promise<T>,
): Promise<T> {
  const session = await connection.startSession();

  try {
    return await session.withTransaction(() => work(session));
  } catch (error: unknown) {
    if (!isUnsupportedTransactionError(error)) throw error;
  } finally {
    await session.endSession();
  }

  return work(undefined);
}
