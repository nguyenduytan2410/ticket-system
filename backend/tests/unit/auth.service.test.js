process.env.MONGO_URI = process.env.MONGO_TEST_URI || 'mongodb://localhost:27018/ticketbox_test';

const bcrypt = require('bcryptjs');
const { connectDb, disconnectDb } = require('../../src/config/db');
const AdminUser = require('../../src/models/AdminUser');
const authService = require('../../src/services/auth.service');

describe('auth.service', () => {
  beforeAll(async () => {
    await connectDb(process.env.MONGO_URI);
  });

  afterAll(async () => {
    await disconnectDb();
  });

  beforeEach(async () => {
    await AdminUser.deleteMany({});
    const passwordHash = await bcrypt.hash('secret123', 10);
    await AdminUser.create({ username: 'tester', passwordHash });
  });

  test('logs in successfully with correct credentials and returns a valid JWT', async () => {
    const { token, admin } = await authService.login('tester', 'secret123');
    expect(admin.username).toBe('tester');
    const decoded = authService.verifyToken(token);
    expect(decoded.username).toBe('tester');
  });

  test('rejects an unknown username', async () => {
    await expect(authService.login('nope', 'secret123')).rejects.toMatchObject({ statusCode: 401 });
  });

  test('rejects an incorrect password', async () => {
    await expect(authService.login('tester', 'wrong')).rejects.toMatchObject({ statusCode: 401 });
  });

  test('verifyToken throws on a bogus token', () => {
    expect(() => authService.verifyToken('not-a-real-token')).toThrow();
  });
});
