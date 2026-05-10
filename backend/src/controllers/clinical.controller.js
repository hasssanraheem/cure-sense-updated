'use strict';

const { v4: uuidv4 }   = require('uuid');
const ClinicalSession  = require('../models/ClinicalSession');
const DialogueSession  = require('../models/DialogueSession');
const { notFound }     = require('../utils/respond');
const { extractEntities }               = require('../services/nlp.client');
const {
  generateDynamicClinicalQuestion,
  generateReportFromHistory,
} = require('../services/groq.client');

// ─── Constants ────────────────────────────────────────────────────────────────

const MAX_TURNS = 7;

// ─── Keyword fallback entity extractor ────────────────────────────────────────
// Runs when the NLP service is unavailable or returns no entities.

const SYMPTOM_WORDS = [
  'pain','ache','aching','fever','headache','migraine','nausea','vomiting','cough',
  'cold','fatigue','tired','tiredness','dizziness','dizziness','swelling','rash',
  'itching','bleeding','shortness of breath','chest pain','stomach pain','back pain',
  'sore throat','runny nose','constipation','diarrhea','insomnia','anxiety','depression',
];

function extractEntitiesFallback(text) {
  const entities = [];
  const lower    = text.toLowerCase();

  // Symptoms
  for (const word of SYMPTOM_WORDS) {
    if (lower.includes(word)) {
      entities.push({ text: word, label: 'symptom', score: 0.8 });
      break; // one symptom chip per turn is enough
    }
  }

  // Severity: "7/10", "8 out of 10", mild/moderate/severe
  const sevNum = text.match(/\b(10|[1-9])\s*(?:\/\s*10|out of 10)\b/i);
  const sevWord = text.match(/\b(mild|moderate|severe|bad|terrible|awful|unbearable|slight|little|lot)\b/i);
  if (sevNum)  entities.push({ text: sevNum[0],  label: 'severity', score: 0.9 });
  else if (sevWord) entities.push({ text: sevWord[0], label: 'severity', score: 0.75 });

  // Duration: "3 days", "two weeks", "since yesterday"
  const dur = text.match(/\b(\d+\s+(?:day|days|week|weeks|month|months|hour|hours|year|years))\b/i)
           || text.match(/\b(since (?:yesterday|last week|this morning|monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/i)
           || text.match(/\b(for (?:a|an|the past|about|around|nearly|almost) [\w\s]+(?:day|week|month|hour|year)s?)\b/i);
  if (dur) entities.push({ text: dur[0], label: 'duration', score: 0.85 });

  // Medication
  const med = text.match(/\b(paracetamol|ibuprofen|aspirin|amoxicillin|metformin|omeprazole|cetirizine|azithromycin|panadol|brufen|disprin|flagyl|augmentin|cough syrup|antibiotic|antacid|inhaler)\b/i);
  if (med) entities.push({ text: med[0], label: 'medication', score: 0.9 });

  // Dosage
  const dos = text.match(/\b\d+\s*(?:mg|ml|g|gram|tablet|tablets|capsule|capsules|pill|pills|drops?|spoon)\b/i);
  if (dos) entities.push({ text: dos[0], label: 'dosage', score: 0.9 });

  // Allergy
  const alg = text.match(/\b(?:allergic to|allergy to|allergy:?)\s+([\w\s]+)/i);
  if (alg) entities.push({ text: alg[0], label: 'allergy', score: 0.9 });

  return entities;
}

const NLP_LABELS = [
  'symptom', 'medical condition', 'body part',
  'severity', 'duration',
  'medication', 'dosage', 'frequency',
  'allergy',
];

const FIRST_QUESTION = 'What symptoms are you experiencing today?';

// ─── startSession ─────────────────────────────────────────────────────────────

const startSession = async (req, res, next) => {
  try {
    const userId    = req.user.userId;
    const sessionId = uuidv4();

    const session = new ClinicalSession({
      sessionId,
      userId,
      currentStage: 0,
      chatHistory:  [{ role: 'assistant', text: FIRST_QUESTION }],
    });

    await session.save();

    res.status(201).json({
      success:    true,
      sessionId,
      turnCount:  0,
      totalTurns: MAX_TURNS,
      question:   FIRST_QUESTION,
      isComplete: false,
    });
  } catch (err) {
    next(err);
  }
};

// ─── sendMessage ──────────────────────────────────────────────────────────────

const sendMessage = async (req, res, next) => {
  try {
    const { sessionId, text } = req.body;
    const userId = req.user.userId;

    if (!text?.trim()) {
      return res.status(400).json({ success: false, error: 'text is required' });
    }

    const session = await ClinicalSession.findOne({ sessionId, userId });
    if (!session) return notFound(res, 'Session not found');
    if (session.status !== 'active') {
      return res.status(400).json({ success: false, error: 'Session already completed' });
    }

    const trimmed = text.trim();

    // Extract clinical entities from the patient's answer
    const nlpResult    = await extractEntities(trimmed, NLP_LABELS);
    const nlpEntities  = nlpResult.entities ?? [];
    const turnEntities = nlpEntities.length ? nlpEntities : extractEntitiesFallback(trimmed);

    // Record patient message
    session.chatHistory.push({ role: 'user', text: trimmed, entities: turnEntities });
    session.currentStage  += 1;
    session.lastActivityAt = new Date();

    // ── Check completion ──────────────────────────────────────────────────────
    if (session.currentStage >= MAX_TURNS) {
      session.status      = 'completed';
      session.completedAt = new Date();

      const report = await generateReportFromHistory(session.chatHistory);
      session.generatedReport = report;

      session.chatHistory.push({
        role: 'assistant',
        text: 'Thank you. I have gathered all the information I need. Your clinical report is ready.',
      });

      await session.save();

      return res.status(200).json({
        success:     true,
        isComplete:  true,
        turnCount:   session.currentStage,
        totalTurns:  MAX_TURNS,
        report,
        chatHistory: session.chatHistory,
        turnEntities,
      });
    }

    // ── Generate next LLM question ────────────────────────────────────────────
    const nextQuestion = await generateDynamicClinicalQuestion(session.chatHistory);

    session.chatHistory.push({ role: 'assistant', text: nextQuestion });
    await session.save();

    return res.status(200).json({
      success:    true,
      isComplete: false,
      turnCount:  session.currentStage,
      totalTurns: MAX_TURNS,
      question:   nextQuestion,
      turnEntities,
    });
  } catch (err) {
    next(err);
  }
};

// ─── getSessions ──────────────────────────────────────────────────────────────

const getSessions = async (req, res, next) => {
  try {
    const sessions = await ClinicalSession.find(
      { userId: req.user.userId, currentStage: { $gt: 0 } },
      'sessionId status currentStage startedAt lastActivityAt completedAt generatedReport sharedWithDoctors sharedAt verificationStatus prescription linkedDialogueSessionId',
    ).sort({ lastActivityAt: -1 });

    res.status(200).json({ success: true, sessions });
  } catch (err) {
    next(err);
  }
};

// ─── shareClinicalSession ──────────────────────────────────────────────────────
// POST /api/v1/clinical/share
// Patient shares their completed clinical session with all doctors by creating
// a shadow DialogueSession that the doctor dashboard can see.

const shareClinicalSession = async (req, res, next) => {
  try {
    const { sessionId } = req.body;
    const userId = req.user.userId;

    if (!sessionId) {
      return res.status(400).json({ success: false, error: 'sessionId is required' });
    }

    const session = await ClinicalSession.findOne({ sessionId, userId });
    if (!session) return notFound(res, 'Session not found');

    if (session.status !== 'completed') {
      return res.status(400).json({ success: false, error: 'Session not completed yet' });
    }

    if (session.sharedWithDoctors) {
      return res.status(200).json({ success: true, message: 'Already shared', sharedAt: session.sharedAt });
    }

    // Build conversation log in DialogueSession format
    const conversationLog = (session.chatHistory || []).map(m => ({
      role:      m.role === 'user' ? 'patient' : 'assistant',
      content:   m.text,
      timestamp: m.timestamp || new Date(),
    }));

    // Build clinical summary from the generated report
    const report = session.generatedReport;
    let summaryText = report?.summary || 'Clinical interview completed.';
    if (report?.riskLevel)           summaryText += `\n\nRisk Level: ${report.riskLevel}`;
    if (report?.recommendations?.length) {
      summaryText += `\n\nRecommendations:\n${report.recommendations.map(r => `• ${r}`).join('\n')}`;
    }

    const sharedAt           = new Date();
    const dialogueSessionId  = uuidv4();

    await DialogueSession.create({
      sessionId:         dialogueSessionId,
      userId,
      conversationLog,
      clinicalSummary:   summaryText,
      summary:           summaryText,
      sharedWithDoctors: true,
      sharedAt,
      status:            'completed_by_limit',
      turnCount:         session.currentStage,
    });

    session.sharedWithDoctors       = true;
    session.sharedAt                = sharedAt;
    session.linkedDialogueSessionId = dialogueSessionId;
    await session.save();

    return res.status(200).json({ success: true, sharedAt, dialogueSessionId });
  } catch (err) {
    next(err);
  }
};

// ─── getSession ───────────────────────────────────────────────────────────────

const getSession = async (req, res, next) => {
  try {
    const session = await ClinicalSession.findOne({
      sessionId: req.params.sessionId,
      userId:    req.user.userId,
    });
    if (!session) return notFound(res, 'Session not found');
    res.status(200).json({ success: true, session });
  } catch (err) {
    next(err);
  }
};

// ─── deleteSession ────────────────────────────────────────────────────────────

const deleteSession = async (req, res, next) => {
  try {
    const result = await ClinicalSession.deleteOne({
      sessionId: req.params.sessionId,
      userId:    req.user.userId,
    });
    if (result.deletedCount === 0) return notFound(res, 'Session not found');
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
};

module.exports = { startSession, sendMessage, getSessions, getSession, deleteSession, shareClinicalSession };
