describe('outbox contracts', () => {
  it('uses stable event types and pending state', () => {
    const event = { id: 'evt_1', accountId: 'acct_1', type: 'activity.created', syncState: 'pending', attempts: 0 };
    expect(event.type).toBe('activity.created');
    expect(event.syncState).toBe('pending');
    expect(event.attempts).toBe(0);
  });
});
