const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const userRoutes     = require('./modules/user/user.routes');
const voiceRoutes    = require('./routes/voice.routes');
const diagnoseRoutes = require('./modules/diagnose/diagnose.routes');
const dialogueRoutes      = require('./routes/dialogue.routes');
const clinicalRoutes      = require('./routes/clinical.routes');
const sharingRoutes       = require('./routes/sharing.routes');
const prescriptionRoutes  = require('./routes/prescription.routes');
const adminRoutes         = require('./routes/admin.routes');
const errorHandler    = require('./middleware/errorHandler');

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL || '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Minimal request logger — prints METHOD URL → STATUS so we can trace 404s
app.use((req, res, next) => {
  res.on('finish', () => {
    console.log(`[HTTP] ${req.method} ${req.path} → ${res.statusCode}`);
  });
  next();
});

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production' ? 100 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/v1', userRoutes);
app.use('/api/v1', voiceRoutes);
app.use('/api/v1/diagnose', diagnoseRoutes);
app.use('/api/v1/dialogue', dialogueRoutes);
app.use('/api/v1/clinical', clinicalRoutes);
app.use('/api/v1',          sharingRoutes);      // /dialogue/share  /sessions/pending  /sessions/:id/detail
app.use('/api/v1/prescription', prescriptionRoutes); // /send  /:sessionId
app.use('/api/v1/admin',        adminRoutes);        // /patients  /doctors  /pending-doctors  /approve/:id

app.use(errorHandler);

module.exports = app;