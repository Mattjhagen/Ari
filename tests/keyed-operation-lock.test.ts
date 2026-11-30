import { KeyedOperationLock } from '../src/services/keyedOperationLock';

describe('recording operation lock', () => {
  it('serializes upload and delete operations for the same recording', async () => {
    const lock = new KeyedOperationLock();
    const order: string[] = [];
    let releaseUpload!: () => void;
    const uploadBarrier = new Promise<void>(resolve => { releaseUpload = resolve; });
    const upload = lock.run('account-a:recording-1', async () => { order.push('upload-start'); await uploadBarrier; order.push('upload-end'); });
    const deletion = lock.run('account-a:recording-1', async () => { order.push('delete'); });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(order).toEqual(['upload-start']);
    releaseUpload();
    await Promise.all([upload, deletion]);
    expect(order).toEqual(['upload-start', 'upload-end', 'delete']);
  });

  it('allows independent accounts and keys to make progress concurrently', async () => {
    const lock = new KeyedOperationLock();
    const result = await Promise.all([
      lock.run('account-a:rec-1', async () => 'a'),
      lock.run('account-b:rec-1', async () => 'b'),
    ]);
    expect(result).toEqual(['a', 'b']);
  });

  it('releases a failed operation so later retries can proceed', async () => {
    const lock = new KeyedOperationLock();
    await expect(lock.run('rec-1', async () => { throw new Error('network'); })).rejects.toThrow('network');
    await expect(lock.run('rec-1', async () => 'retried')).resolves.toBe('retried');
  });
});
