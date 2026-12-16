const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const app = require('./src/app');
const env = require('./src/config/env');
const db = require('./src/config/db');
const { setSocketIO } = require('./src/services/notificationService');
const { startScheduler } = require('./src/services/schedulerService');

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: env.clientUrl,
    credentials: true,
  },
});

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    socket.userId = decoded.id;
  } catch {
    // Allow anonymous socket connection without personal room
  }
  next();
});

io.on('connection', (socket) => {
  if (socket.userId) {
    socket.join(`user:${socket.userId}`);
  }
});

setSocketIO(io);

async function bootstrap() {
  try {
    await db.testConnection();
    console.log(`[Inkspire] Connected to MySQL (${env.db.database})`);
  } catch (err) {
    console.warn(`[Inkspire] MySQL connection check failed: ${err.message}`);
    console.warn('[Inkspire] Make sure backend/.env is configured and run `npm run db:init` & `npm run db:seed`.');
  }

  startScheduler(30000);

  server.listen(env.port, () => {
    console.log(`[Inkspire] Server listening on http://localhost:${env.port}`);
  });
}

bootstrap();
