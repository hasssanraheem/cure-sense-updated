'use strict';

const { Server } = require('socket.io');
const { verifyAccessToken } = require('./utils/tokens');

let io;

function init(server) {
  io = new Server(server, {
    cors: { origin: '*' },
  });

  // Authenticate socket connections using the same JWT as HTTP
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Unauthorized'));
    try {
      const payload = verifyAccessToken(token);
      socket.userId = payload.userId;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    // Each patient joins their own room for targeted events
    socket.join(`patient:${socket.userId}`);
    console.log(`[Socket] User ${socket.userId} connected`);
    socket.on('disconnect', () => {
      console.log(`[Socket] User ${socket.userId} disconnected`);
    });
  });

  return io;
}

function getIo() {
  return io;
}

module.exports = { init, getIo };
