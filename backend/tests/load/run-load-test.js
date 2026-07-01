/**
 * Empirical proof that the hold flow cannot over-sell: fires thousands of
 * concurrent POST /api/bookings/hold requests at a real, already-running
 * backend (full Express + Redis + Mongo stack, not an in-process call) and
 * asserts the number of tickets actually held never exceeds the pool size —
 * mirroring the "~5,000 users hit the gate at once" scenario from the brief.
 *
 * Prerequisites: docker-compose mongo/redis running, backend dev server
 * running on the configured host/port (npm run dev -w backend).
 */
const http = require('http');
const { connectDb, disconnectDb } = require('../../src/config/db');
const { getRedisClient, closeRedis } = require('../../src/config/redis');
const TicketType = require('../../src/models/TicketType');
const Ticket = require('../../src/models/Ticket');
const Booking = require('../../src/models/Booking');
const { poolKey } = require('../../src/services/hold.service');
const { TICKET_STATUS } = require('../../src/utils/constants');

const API_HOST = process.env.LOAD_TEST_HOST || 'localhost';
const API_PORT = parseInt(process.env.LOAD_TEST_PORT, 10) || 4000;
const POOL_SIZE = parseInt(process.env.LOAD_TEST_POOL_SIZE, 10) || 50;
const CONCURRENT_REQUESTS = parseInt(process.env.LOAD_TEST_REQUESTS, 10) || 5000;

const agent = new http.Agent({ keepAlive: true, maxSockets: 500 });

function postHold(ticketTypeId) {
  return new Promise((resolve) => {
    const body = JSON.stringify({ ticketTypeId: String(ticketTypeId) });
    const req = http.request(
      {
        host: API_HOST,
        port: API_PORT,
        path: '/api/bookings/hold',
        method: 'POST',
        agent,
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => resolve({ statusCode: res.statusCode, body: data }));
      }
    );
    req.on('error', (err) => resolve({ statusCode: 0, error: err.message }));
    req.write(body);
    req.end();
  });
}

async function main() {
  console.log(`\n=== Load test: ${CONCURRENT_REQUESTS} concurrent hold requests against a ${POOL_SIZE}-ticket pool ===\n`);

  await connectDb();
  const redis = getRedisClient();

  console.log('Seeding a dedicated, deterministic-size ticket type for this run...');
  await Ticket.deleteMany({ code: /^LOAD-/ });
  await TicketType.deleteMany({ name: 'LoadTest' });
  const ticketType = await TicketType.create({ name: 'LoadTest', price: 100000, totalQuantity: POOL_SIZE });
  const tickets = await Ticket.insertMany(
    Array.from({ length: POOL_SIZE }, (_, i) => ({
      ticketTypeId: ticketType._id,
      code: `LOAD-${String(i + 1).padStart(4, '0')}`,
    }))
  );
  await redis.del(poolKey(ticketType._id));
  await redis.sadd(
    poolKey(ticketType._id),
    tickets.map((t) => String(t._id))
  );

  console.log(`Firing ${CONCURRENT_REQUESTS} concurrent POST /api/bookings/hold requests at http://${API_HOST}:${API_PORT}...`);
  const start = Date.now();
  const results = await Promise.all(Array.from({ length: CONCURRENT_REQUESTS }, () => postHold(ticketType._id)));
  const durationMs = Date.now() - start;

  const succeeded = results.filter((r) => r.statusCode === 201);
  const conflicted = results.filter((r) => r.statusCode === 409);
  const other = results.filter((r) => r.statusCode !== 201 && r.statusCode !== 409);

  console.log(`\nCompleted in ${durationMs}ms (${(CONCURRENT_REQUESTS / (durationMs / 1000)).toFixed(0)} req/s)`);
  console.log(`  201 Created (won a ticket):     ${succeeded.length}`);
  console.log(`  409 Conflict (no ticket left):  ${conflicted.length}`);
  console.log(`  Other/errors:                   ${other.length}`);
  if (other.length > 0) {
    console.log('  Sample of unexpected responses:', other.slice(0, 3));
  }

  const heldCount = await Ticket.countDocuments({ ticketTypeId: ticketType._id, status: TICKET_STATUS.HELD });
  const remainingPool = await redis.scard(poolKey(ticketType._id));
  const bookingCount = await Booking.countDocuments({ ticketTypeId: ticketType._id });

  console.log(`\nMongo tickets with status=held: ${heldCount} (expected ${POOL_SIZE})`);
  console.log(`Redis pool remaining:            ${remainingPool} (expected 0)`);
  console.log(`Bookings created:                ${bookingCount} (expected ${POOL_SIZE})`);

  const pass =
    succeeded.length === POOL_SIZE && heldCount === POOL_SIZE && remainingPool === 0 && bookingCount === POOL_SIZE;

  console.log(`\n=== RESULT: ${pass ? 'PASS — no over-sell occurred' : 'FAIL — over-sell or inconsistency detected'} ===\n`);

  await Ticket.deleteMany({ ticketTypeId: ticketType._id });
  await Booking.deleteMany({ ticketTypeId: ticketType._id });
  await TicketType.deleteOne({ _id: ticketType._id });
  await redis.del(poolKey(ticketType._id));

  await disconnectDb();
  await closeRedis();
  process.exit(pass ? 0 : 1);
}

main().catch((err) => {
  console.error('Load test crashed:', err);
  process.exit(1);
});
