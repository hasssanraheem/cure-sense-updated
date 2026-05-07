'use strict';

const { v4: uuidv4 } = require('uuid');
const DiagnoseSession = require('./diagnoseSession.model');
const { getIo } = require('../../socket');

const PLACEHOLDER =
  'Thank you for sharing your symptoms. A doctor will review your case shortly. ' +
  'Please continue describing any other symptoms you have.';

const sendMessage = async (req, res, next) => {
  try {
    const { content, sessionId } = req.body;
    const patientId = req.user.userId;

    if (!content?.trim()) {
      return res.status(400).json({ success: false, message: 'content is required' });
    }

    let session;
    if (sessionId) {
      session = await DiagnoseSession.findOne({ sessionId, patientId });
      if (!session) {
        return res.status(404).json({ success: false, message: 'Session not found' });
      }
    } else {
      session = new DiagnoseSession({ patientId, sessionId: uuidv4() });
    }

    session.messages.push({ role: 'patient', content: content.trim() });

    // ─── LLM INTEGRATION POINT ───────────────────────────────────────────────
    // Replace PLACEHOLDER with the LLM response, e.g.:
    //   const completion = await openai.chat.completions.create({
    //     model: 'gpt-4o',
    //     messages: session.messages.map(m => ({ role: m.role, content: m.content })),
    //   });
    //   const reply = completion.choices[0].message.content;
    const reply = PLACEHOLDER;
    // ─────────────────────────────────────────────────────────────────────────

    session.messages.push({ role: 'assistant', content: reply });
    await session.save();

    // Notify the patient's connected devices in real time
    getIo().to(`patient:${patientId}`).emit('session:updated', {
      sessionId:    session.sessionId,
      status:       session.status,
      messageCount: session.messages.length,
      updatedAt:    session.updatedAt,
    });

    const newMessages = session.messages.slice(-2);

    res.status(200).json({ success: true, sessionId: session.sessionId, messages: newMessages });
  } catch (err) {
    next(err);
  }
};

const getSession = async (req, res, next) => {
  try {
    const session = await DiagnoseSession.findOne({
      sessionId: req.params.sessionId,
      patientId: req.user.userId,
    });
    if (!session) {
      return res.status(404).json({ success: false, message: 'Session not found' });
    }
    res.status(200).json({ success: true, session });
  } catch (err) {
    next(err);
  }
};

const listSessions = async (req, res, next) => {
  try {
    const sessions = await DiagnoseSession.find(
      { patientId: req.user.userId },
      'sessionId status createdAt updatedAt messages',
    ).sort({ updatedAt: -1 });
    res.status(200).json({
      success: true,
      sessions: sessions.map(s => ({
        sessionId:    s.sessionId,
        status:       s.status,
        createdAt:    s.createdAt,
        updatedAt:    s.updatedAt,
        messageCount: s.messages.length,
      })),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { sendMessage, getSession, listSessions };
