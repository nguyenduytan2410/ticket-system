const bcrypt = require('bcryptjs');
const { connectDb, disconnectDb } = require('../config/db');
const { getRedisClient, closeRedis } = require('../config/redis');
const env = require('../config/env');
const logger = require('../utils/logger');
const TicketType = require('../models/TicketType');
const Ticket = require('../models/Ticket');
const Booking = require('../models/Booking');
const AdminUser = require('../models/AdminUser');
const { poolKey } = require('../services/hold.service');

const TICKET_TYPE_DEFS = [
  { name: 'VIP', price: 1500000, totalQuantity: 100 },
  { name: 'Standard', price: 500000, totalQuantity: 400 },
];

async function seed() {
  if (env.nodeEnv === 'production') {
    throw new Error('Refusing to run the destructive seed script with NODE_ENV=production');
  }

  await connectDb();
  const redis = getRedisClient();

  logger.info('Clearing existing collections and Redis state...');
  await Promise.all([
    TicketType.deleteMany({}),
    Ticket.deleteMany({}),
    Booking.deleteMany({}),
    AdminUser.deleteMany({}),
  ]);
  await redis.flushdb();

  logger.info('Creating ticket types and tickets...');
  for (const def of TICKET_TYPE_DEFS) {
    const ticketType = await TicketType.create({
      name: def.name,
      price: def.price,
      totalQuantity: def.totalQuantity,
    });

    const prefix = def.name.slice(0, 3).toUpperCase();
    const tickets = await Ticket.insertMany(
      Array.from({ length: def.totalQuantity }, (_, i) => ({
        ticketTypeId: ticketType._id,
        code: `${prefix}-${String(i + 1).padStart(4, '0')}`,
      }))
    );

    await redis.sadd(poolKey(ticketType._id), tickets.map((t) => String(t._id)));
    logger.info(`  ${def.name}: ${def.totalQuantity} tickets @ ${def.price} (id=${ticketType._id})`);
  }

  logger.info('Creating admin user...');
  const passwordHash = await bcrypt.hash(env.adminSeedPassword, 10);
  await AdminUser.create({ username: env.adminSeedUsername, passwordHash });
  logger.info(`  admin username: ${env.adminSeedUsername}`);

  const totalTickets = TICKET_TYPE_DEFS.reduce((sum, d) => sum + d.totalQuantity, 0);
  logger.info(`Seed complete. ${totalTickets} tickets created.`);
}

seed()
  .then(async () => {
    await disconnectDb();
    await closeRedis();
    process.exit(0);
  })
  .catch(async (err) => {
    logger.error('Seed failed:', err);
    await disconnectDb().catch(() => {});
    await closeRedis().catch(() => {});
    process.exit(1);
  });
