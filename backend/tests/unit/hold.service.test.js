// Run against the real local Mongo/Redis (docker) on isolated test
// namespaces, rather than mocks — this is the logic that must guarantee no
// over-sell, so the test needs Mongo's real atomic findOneAndUpdate semantics
// and Redis's real atomicity under genuine parallel requests.
process.env.MONGO_URI = process.env.MONGO_TEST_URI || 'mongodb://localhost:27018/ticketbox_test';
process.env.REDIS_URL = process.env.REDIS_TEST_URL || 'redis://localhost:6379/15';

const { connectDb, disconnectDb } = require('../../src/config/db');
const { getRedisClient, closeRedis } = require('../../src/config/redis');
const TicketType = require('../../src/models/TicketType');
const Ticket = require('../../src/models/Ticket');
const Booking = require('../../src/models/Booking');
const holdService = require('../../src/services/hold.service');
const { TICKET_STATUS, BOOKING_STATUS } = require('../../src/utils/constants');

describe('hold.service', () => {
  let ticketType;
  let redis;
  const POOL_SIZE = 5;

  beforeAll(async () => {
    await connectDb(process.env.MONGO_URI);
    redis = getRedisClient();
  });

  afterAll(async () => {
    await disconnectDb();
    await closeRedis();
  });

  beforeEach(async () => {
    await Promise.all([Ticket.deleteMany({}), TicketType.deleteMany({}), Booking.deleteMany({})]);
    await redis.flushdb();

    ticketType = await TicketType.create({ name: 'Test', price: 100000, totalQuantity: POOL_SIZE });
    const tickets = await Ticket.insertMany(
      Array.from({ length: POOL_SIZE }, (_, i) => ({ ticketTypeId: ticketType._id, code: `T-${i}` }))
    );
    await redis.sadd(
      holdService.poolKey(ticketType._id),
      tickets.map((t) => String(t._id))
    );
  });

  test('N concurrent holds (N >> pool size) result in exactly poolSize successes and no duplicate ticket assignment', async () => {
    const N = 50; // far more concurrent requesters than the 5 available tickets

    const results = await Promise.allSettled(
      Array.from({ length: N }, () => holdService.acquireHold(ticketType._id))
    );

    const succeeded = results.filter((r) => r.status === 'fulfilled');
    const failed = results.filter((r) => r.status === 'rejected');

    expect(succeeded).toHaveLength(POOL_SIZE);
    expect(failed).toHaveLength(N - POOL_SIZE);
    failed.forEach((r) => expect(r.reason.statusCode).toBe(409));

    const heldTicketIds = succeeded.map((r) => String(r.value.ticket._id));
    expect(new Set(heldTicketIds).size).toBe(POOL_SIZE); // no ticket handed out twice

    const heldCountInMongo = await Ticket.countDocuments({
      ticketTypeId: ticketType._id,
      status: TICKET_STATUS.HELD,
    });
    expect(heldCountInMongo).toBe(POOL_SIZE);

    const remainingAvailable = await holdService.getAvailableCount(ticketType._id);
    expect(remainingAvailable).toBe(0);
  });

  test('acquireHold rejects with 409 when the pool is empty', async () => {
    await redis.del(holdService.poolKey(ticketType._id));

    await expect(holdService.acquireHold(ticketType._id)).rejects.toMatchObject({ statusCode: 409 });
  });

  test('releaseHold returns the ticket to available and back into the Redis pool', async () => {
    const { ticket } = await holdService.acquireHold(ticketType._id);

    await holdService.releaseHold(ticket._id);

    const updated = await Ticket.findById(ticket._id);
    expect(updated.status).toBe(TICKET_STATUS.AVAILABLE);
    expect(updated.holdId).toBeNull();
    expect(updated.holdExpiresAt).toBeNull();

    const available = await holdService.getAvailableCount(ticketType._id);
    expect(available).toBe(POOL_SIZE);
  });

  test('releaseHold marks the pending booking as expired', async () => {
    const { ticket, holdId, holdExpiresAt } = await holdService.acquireHold(ticketType._id);
    const booking = await Booking.create({
      ticketId: ticket._id,
      ticketTypeId: ticketType._id,
      status: BOOKING_STATUS.PENDING_PAYMENT,
      holdExpiresAt,
      amount: ticketType.price,
    });

    await holdService.releaseHold(ticket._id);

    const updatedBooking = await Booking.findById(booking._id);
    expect(updatedBooking.status).toBe(BOOKING_STATUS.EXPIRED);
    expect(holdId).toBeTruthy();
  });

  test('releaseHold is idempotent — a second call on an already-released ticket is a safe no-op', async () => {
    const { ticket } = await holdService.acquireHold(ticketType._id);

    await holdService.releaseHold(ticket._id);
    const result = await holdService.releaseHold(ticket._id);

    expect(result).toBeNull();
    const available = await holdService.getAvailableCount(ticketType._id);
    expect(available).toBe(POOL_SIZE); // not POOL_SIZE + 1
  });
});
