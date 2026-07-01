process.env.MONGO_URI = process.env.MONGO_TEST_URI || 'mongodb://localhost:27018/ticketbox_test';
process.env.REDIS_URL = process.env.REDIS_TEST_URL || 'redis://localhost:6379/15';

const { connectDb, disconnectDb } = require('../../src/config/db');
const { getRedisClient, closeRedis } = require('../../src/config/redis');
const TicketType = require('../../src/models/TicketType');
const Ticket = require('../../src/models/Ticket');
const Booking = require('../../src/models/Booking');
const holdService = require('../../src/services/hold.service');
const paymentService = require('../../src/services/payment.service');
const { TICKET_STATUS, BOOKING_STATUS } = require('../../src/utils/constants');

const buyerInfo = { buyerName: 'Nguyen Van A', buyerEmail: 'a@example.com', buyerPhone: '0901234567' };

describe('payment.service', () => {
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
    await Promise.all([Ticket.deleteMany({}), TicketType.deleteMany({}), Booking.deleteMany({})]);
    await redis.flushdb();
    ticketType = await TicketType.create({ name: 'Test', price: 200000, totalQuantity: 3 });
    const tickets = await Ticket.insertMany(
      Array.from({ length: 3 }, (_, i) => ({ ticketTypeId: ticketType._id, code: `T-${i}` }))
    );
    await redis.sadd(
      holdService.poolKey(ticketType._id),
      tickets.map((t) => String(t._id))
    );
  });

  async function createPendingBooking() {
    const { ticket, holdExpiresAt } = await holdService.acquireHold(ticketType._id);
    const booking = await Booking.create({
      ticketId: ticket._id,
      ticketTypeId: ticketType._id,
      status: BOOKING_STATUS.PENDING_PAYMENT,
      holdExpiresAt,
      amount: ticketType.price,
    });
    return { ticket, booking };
  }

  test('confirms payment on a valid pending booking and marks the ticket sold', async () => {
    const { ticket, booking } = await createPendingBooking();

    const result = await paymentService.confirmPayment(booking._id, buyerInfo);

    expect(result.booking.status).toBe(BOOKING_STATUS.PAID);
    expect(result.ticket.status).toBe(TICKET_STATUS.SOLD);

    const reloadedTicket = await Ticket.findById(ticket._id);
    expect(reloadedTicket.status).toBe(TICKET_STATUS.SOLD);
  });

  test('rejects payment on an expired booking', async () => {
    const { booking } = await createPendingBooking();
    await Booking.updateOne({ _id: booking._id }, { $set: { holdExpiresAt: new Date(Date.now() - 1000) } });

    await expect(paymentService.confirmPayment(booking._id, buyerInfo)).rejects.toMatchObject({
      statusCode: 410,
    });
  });

  test('rejects double payment confirmation on an already-paid booking', async () => {
    const { booking } = await createPendingBooking();
    await paymentService.confirmPayment(booking._id, buyerInfo);

    await expect(paymentService.confirmPayment(booking._id, buyerInfo)).rejects.toMatchObject({
      statusCode: 410,
    });
  });

  test('rejects payment for a booking whose ticket was already released', async () => {
    const { ticket, booking } = await createPendingBooking();
    await holdService.releaseHold(ticket._id);

    await expect(paymentService.confirmPayment(booking._id, buyerInfo)).rejects.toThrow();
  });
});
