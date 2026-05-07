require('dotenv').config();
const http = require('http');
const connect = require('./src/config/db');
const app = require('./src/app');
const { init: initSocket } = require('./src/socket');
const { connectTranscriptionService } = require('./src/services/transcription.client');

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);
initSocket(server);

connect()
  .then(() => {
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
    connectTranscriptionService();
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });