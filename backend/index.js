require('dotenv').config();
const connect = require('./src/config/db');
const app = require('./src/app');
const { connectTranscriptionService } = require('./src/services/transcription.client');

const PORT = process.env.PORT || 5000;

connect()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
    connectTranscriptionService();
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });