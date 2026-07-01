process.env.MONGO_URI = process.env.MONGO_TEST_URI || 'mongodb://localhost:27018/ticketbox_test';
process.env.REDIS_URL = process.env.REDIS_TEST_URL || 'redis://localhost:6379/15';

const { connectDb, disconnectDb } = require('../../src/config/db');
const { getRedisClient, closeRedis } = require('../../src/config/redis');
const TicketType = require('../../src/models/TicketType');
const Ticket = require('../../src/models/Ticket');
const holdService = require('../../src/services/hold.service');
const { sweepExpiredHolds } = require('../../src/jobs/releaseExpiredHolds.job');
const { TICKET_STATUS } = require('../../src/utils/constants');

describe('releaseExpiredHolds.job (sweeper safety net)', () => {
  let ticketType;
  let redis;

  beforeAll(async () => {
    await connectDb(process.env.MONGO_URI);
    redis = getRedisClient();
  });

  afterAll(async () => {
    await disconnectDb();
    await closeRedis();
  });

  beforeEach(async () => {
    await Promise.all([Ticket.deleteMany({}), TicketType.deleteMany({})]);
    await redis.flushdb();
    ticketType = await TicketType.create({ name: 'Test', price: 50000, totalQuantity: 3 });
  });

  test('releases a ticket whose holdExpiresAt is in the past, even without a Redis TTL event', async () => {
    // Simulate a hold that Mongo still thinks is active but whose Redis hold
    // key is already gone (e.g. the keyspace-notification event was missed).
    const ticket = await Ticket.create({
      ticketTypeId: ticketType._id,
      code: 'T-EXPIRED',
      status: TICKET_STATUS.HELD,
      holdId: 'stale-hold',
      holdExpiresAt: new Date(Date.now() - 60 * 1000), // 1 minute in the past
    });

    await sweepExpiredHolds();

    const reloaded = await Ticket.findById(ticket._id);
    expect(reloaded.status).toBe(TICKET_STATUS.AVAILABLE);
    expect(reloaded.holdId).toBeNull();

    const available = await holdService.getAvailableCount(ticketType._id);
    expect(available).toBe(1); // ticket restored to the Redis pool too
  });

  test('does not touch a hold whose holdExpiresAt is still in the future', async () => {
    const ticket = await Ticket.create({
      ticketTypeId: ticketType._id,
      code: 'T-ACTIVE',
      status: TICKET_STATUS.HELD,
      holdId: 'active-hold',
      holdExpiresAt: new Date(Date.now() + 60 * 1000),
    });

    await sweepExpiredHolds();

    const reloaded = await Ticket.findById(ticket._id);
    expect(reloaded.status).toBe(TICKET_STATUS.HELD);
  });
});
