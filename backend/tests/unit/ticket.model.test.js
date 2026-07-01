process.env.MONGO_URI = process.env.MONGO_TEST_URI || 'mongodb://localhost:27018/ticketbox_test';

const { connectDb, disconnectDb } = require('../../src/config/db');
const Ticket = require('../../src/models/Ticket');
const TicketType = require('../../src/models/TicketType');

describe('Ticket model', () => {
  let ticketType;

  beforeAll(async () => {
    await connectDb(process.env.MONGO_URI);
  });

  afterAll(async () => {
    await disconnectDb();
  });

  beforeEach(async () => {
    await Ticket.deleteMany({});
    await TicketType.deleteMany({});
    ticketType = await TicketType.create({ name: 'Test', price: 1000, totalQuantity: 1 });
  });

  test('defaults status to available and version to 0', async () => {
    const ticket = await Ticket.create({ ticketTypeId: ticketType._id, code: 'X-1' });
    expect(ticket.status).toBe('available');
    expect(ticket.version).toBe(0);
  });

  test('rejects an invalid status value', async () => {
    const ticket = new Ticket({ ticketTypeId: ticketType._id, code: 'X-2', status: 'bogus' });
    await expect(ticket.validate()).rejects.toThrow();
  });

  test('requires ticketTypeId and code', async () => {
    const ticket = new Ticket({});
    await expect(ticket.validate()).rejects.toThrow();
  });

  test('enforces unique code', async () => {
    await Ticket.create({ ticketTypeId: ticketType._id, code: 'DUP-1' });
    await expect(Ticket.create({ ticketTypeId: ticketType._id, code: 'DUP-1' })).rejects.toThrow();
  });
});
