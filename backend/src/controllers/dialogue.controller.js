'use strict';

const { v4: uuidv4 } = require('uuid');
const DialogueSession  = require('../models/DialogueSession');
const { notFound }     = require('../utils/respond');
const { extractEntities } = require('../services/nlp.client');
const { generateQuestion, generateClinicalSummary } = require('../services/groq.client');
const {
  analyzeGaps,
  mergeEntities,
  mapEntitiesToClinical,
  isSessionComplete,
  getCompletionPercentage,
} = require('../services/clinicalGapAnalyzer');

const FIRST_QUESTION = 'What symptoms are you experiencing?';

// ─── startSession ─────────────────────────────────────────────────────────────

const startSession = async (req, res, next) => {
  try {
    const userId    = req.user.userId;
    const sessionId = uuidv4();

    const session = new DialogueSession({
      sessionId,
      userId,
      questionHistory: [FIRST_QUESTION],
      conversationLog: [{ role: 'assistant', content: FIRST_QUESTION }],
    });

    await session.save();

    res.status(201).json({
      success:                   true,
      sessionId,
      question:                  FIRST_QUESTION,
      turnCount:                 0,
      maxTurns:                  session.maxTurns,
      clinicalElementsCollected: session.clinicalElementsCollected,
      completionPercentage:      0,
    });
  } catch (err) {
    next(err);
  }
};

// ─── respondToSession ─────────────────────────────────────────────────────────

const respondToSession = async (req, res, next) => {
  try {
    const { sessionId, text } = req.body;
    const userId = req.user.userId;

    if (!text?.trim()) {
      return res.status(400).json({ success: false, error: 'text is required' });
    }
    if (text.length > 1000) {
      return res.status(400).json({ success: false, error: 'text exceeds 1000 characters' });
    }

    const session = await DialogueSession.findOne({ sessionId, userId });
    if (!session) return notFound(res, 'Session not found');
    if (session.status !== 'active') {
      return res.status(400).json({ success: false, error: 'Session already completed' });
    }

    const trimmed = text.trim();

    // Log patient response
    session.conversationLog.push({ role: 'patient', content: trimmed });
    session.responseHistory.push({ text: trimmed });

    // NLP extraction — graceful on failure (client returns empty entities)
    const nlpResult   = await extractEntities(trimmed);
    const newEntities = (nlpResult.entities || []).map(e => ({
      ...e,
      turnExtracted: session.turnCount + 1,
    }));

    // Merge entities and remap clinical flags
    session.extractedEntities = mergeEntities(
      session.extractedEntities.toObject ? session.extractedEntities.toObject() : [...session.extractedEntities],
      newEntities,
    );

    const updatedClinical = mapEntitiesToClinical(
      session.extractedEntities,
      session.clinicalElementsCollected.toObject
        ? session.clinicalElementsCollected.toObject()
        : { ...session.clinicalElementsCollected },
    );
    Object.assign(session.clinicalElementsCollected, updatedClinical);
    session.markModified('clinicalElementsCollected');

    session.turnCount      += 1;
    session.lastActivityAt  = new Date();

    // ── Check completion ───────────────────────────────────────────────────────
    const clinicalDone = isSessionComplete(updatedClinical);
    const limitReached  = session.turnCount >= session.maxTurns;

    if (clinicalDone || limitReached) {
      const reason = clinicalDone ? 'completed_by_completion' : 'completed_by_limit';
      session.status = reason;

      const clinicalSummary = await generateClinicalSummary(session);
      session.clinicalSummary = clinicalSummary;
      await session.save();

      return res.status(200).json({
        success:          true,
        isComplete:       true,
        reason,
        clinicalSummary,
        turnEntities:      newEntities,
        extractedEntities: session.extractedEntities,
        conversationLog:   session.conversationLog,
      });
    }

    // ── Continue session ───────────────────────────────────────────────────────
    const nextElement  = analyzeGaps(updatedClinical);
    const nextQuestion = await generateQuestion(
      session.conversationLog,
      session.extractedEntities,
      nextElement,
    );

    session.questionHistory.push(nextQuestion);
    session.conversationLog.push({ role: 'assistant', content: nextQuestion });

    await session.save();

    return res.status(200).json({
      success:                   true,
      isComplete:                false,
      nextQuestion,
      turnCount:                 session.turnCount,
      maxTurns:                  session.maxTurns,
      turnEntities:              newEntities,
      extractedEntities:         session.extractedEntities,
      clinicalElementsCollected: session.clinicalElementsCollected,
      completionPercentage:      getCompletionPercentage(updatedClinical),
    });
  } catch (err) {
    next(err);
  }
};

// ─── getSession ───────────────────────────────────────────────────────────────

const getSession = async (req, res, next) => {
  try {
    const session = await DialogueSession.findOne({
      sessionId: req.params.sessionId,
      userId:    req.user.userId,
    });
    if (!session) return notFound(res, 'Session not found');
    res.status(200).json({ success: true, session });
  } catch (err) {
    next(err);
  }
};

// ─── getSessions ──────────────────────────────────────────────────────────────

const getSessions = async (req, res, next) => {
  try {
    const sessions = await DialogueSession.find(
      { userId: req.user.userId, turnCount: { $gt: 0 } },
      'sessionId status startedAt lastActivityAt turnCount maxTurns clinicalElementsCollected',
    ).sort({ lastActivityAt: -1 });

    res.status(200).json({ success: true, sessions });
  } catch (err) {
    next(err);
  }
};

// ─── deleteSession ────────────────────────────────────────────────────────────

const deleteSession = async (req, res, next) => {
  try {
    const result = await DialogueSession.deleteOne({
      sessionId: req.params.sessionId,
      userId:    req.user.userId,
    });
    if (result.deletedCount === 0) return notFound(res, 'Session not found');
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};

module.exports = { startSession, respondToSession, getSession, getSessions, deleteSession };
