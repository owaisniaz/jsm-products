import type { ClientSession, Connection } from 'mongoose';
import { runInTransaction } from './transaction.helper.js';

describe('runInTransaction', () => {
  const withTransaction = vi.fn();
  const endSession = vi.fn();
  const startSession = vi.fn();
  const session = { withTransaction, endSession } as unknown as ClientSession;
  const connection = { startSession } as unknown as Connection;

  beforeEach(() => {
    withTransaction.mockReset();
    endSession.mockReset().mockResolvedValue(undefined);
    startSession.mockReset().mockResolvedValue(session);
  });

  it('runs work inside a session and ends the session', async () => {
    const result = { ok: true };
    const work = vi.fn().mockResolvedValue(result);
    withTransaction.mockImplementation(
      async (callback: () => Promise<unknown>) => callback(),
    );

    await expect(runInTransaction(connection, work)).resolves.toBe(result);
    expect(work).toHaveBeenCalledWith(session);
    expect(endSession).toHaveBeenCalledOnce();
  });

  it('retries work without a session when transactions are unsupported', async () => {
    const unsupportedError = Object.assign(
      new Error('Transaction numbers are only allowed on a replica set member'),
      { code: 20, codeName: 'IllegalOperation' },
    );
    const result = { ok: true };
    const work = vi.fn().mockResolvedValue(result);
    withTransaction.mockRejectedValueOnce(unsupportedError);

    await expect(runInTransaction(connection, work)).resolves.toBe(result);
    expect(endSession).toHaveBeenCalledOnce();
    expect(work).toHaveBeenCalledOnce();
    expect(work).toHaveBeenCalledWith(undefined);
  });

  it('does not retry work for unrelated errors', async () => {
    const failure = new Error('Database operation failed');
    const work = vi.fn();
    withTransaction.mockRejectedValueOnce(failure);

    await expect(runInTransaction(connection, work)).rejects.toBe(failure);
    expect(work).not.toHaveBeenCalled();
    expect(endSession).toHaveBeenCalledOnce();
  });
});
