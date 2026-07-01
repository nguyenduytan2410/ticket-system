const { Server } = require('socket.io');
const env = require('./env');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigin,
      methods: ['GET', 'POST'],
    },
  });

  // Optional admin authentication: if the handshake carries a JWT, verify it
  // and mark the socket as admin so it can join the admin room. Anonymous
  // connections are still allowed through — the same io instance also serves
  // the public home/booking pages, which need no auth.
  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (token) {
      try {
        // Required lazily to avoid a require-time circular dependency
        // (auth.service -> models, loaded well before sockets are needed).
        const { verifyToken } = require('../services/auth.service');
        socket.data.isAdmin = true;
        socket.data.adminPayload = verifyToken(token);
      } catch (err) {
        socket.data.isAdmin = false;
      }
    }
    next();
  });

  return io;
}

// Singleton getter so services/controllers can broadcast without
// threading the io instance through every function call.
function getIo() {
  if (!io) {
    throw new Error('Socket.io has not been initialized yet. Call initSocket(httpServer) first.');
  }
  return io;
}

// Non-throwing variant for opportunistic broadcasts from services that must
// also work standalone (e.g. in unit tests) when no HTTP/socket server is running.
function getIoSafe() {
  return io;
}

module.exports = { initSocket, getIo, getIoSafe };
