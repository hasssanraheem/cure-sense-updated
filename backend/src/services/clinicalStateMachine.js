'use strict';

// ─── Stage definitions (strict order) ─────────────────────────────────────────

const STAGES = ['symptom', 'severity', 'duration', 'medications', 'allergies'];

const TOTAL_STAGES = STAGES.length; // 5

const STAGE_INDEX = Object.fromEntries(STAGES.map((s, i) => [s, i]));

// ─── Deterministic question templates ─────────────────────────────────────────

const STAGE_QUESTIONS = {
  symptom:     'What symptoms are you experiencing today?',
  severity:    'On a scale of 1 to 10, how severe are your symptoms? (1 = very mild, 10 = worst imaginable)',
  duration:    'How long have you been experiencing these symptoms? (e.g. 2 days, 1 week)',
  medications: 'What medications are you currently taking? (Say "none" if you are not taking any)',
  allergies:   'Do you have any drug or food allergies? (Say "none" if you do not have any)',
};

// ─── GLiNER labels focused per stage (more accurate extraction) ───────────────

const STAGE_LABELS = {
  symptom:     ['symptom', 'medical condition', 'body part'],
  severity:    ['severity'],
  duration:    ['duration'],
  medications: ['medication', 'dosage', 'frequency'],
  allergies:   ['allergy'],
};

// ─── Helpers ───────────────────────────────────────────────────────────────────

function getStageName(index) {
  return STAGES[index] ?? null;
}

function isComplete(stageIndex) {
  return stageIndex >= STAGES.length;
}

/**
 * Returns the question to ask for a given stage.
 * If the stage is medications or allergies and the user's profile already has
 * data, returns a confirmation question instead.
 */
function getQuestion(stage, profileData = null) {
  if (stage === 'medications') {
    const meds = profileData?.medications ?? [];
    if (meds.length > 0) {
      return `Your profile shows you're taking: ${meds.join(', ')}. Is this still accurate, or have your medications changed?`;
    }
  }
  if (stage === 'allergies') {
    const allergies = profileData?.allergies ?? [];
    if (allergies.length > 0) {
      return `Your profile shows these allergies: ${allergies.join(', ')}. Is this still accurate, or have any changed?`;
    }
  }
  return STAGE_QUESTIONS[stage];
}

/**
 * Returns true when the stage is medications/allergies and the profile
 * already has data — the mobile should offer Yes/No quick-reply buttons.
 */
function needsProfileConfirm(stage, profileData) {
  if (stage === 'medications') return (profileData?.medications ?? []).length > 0;
  if (stage === 'allergies')   return (profileData?.allergies   ?? []).length > 0;
  return false;
}

/**
 * Detect "none" answers for medications/allergies so we can save [] to profile.
 */
function isNoneAnswer(text) {
  return /\b(none|no|nil|n\/a|nothing|not taking|no allergies|no medications|don['']t have|do not have)\b/i.test(text);
}

/**
 * Extract medication/allergy names from GLiNER entities, falling back to raw text.
 */
function parseListFromEntities(entities, category) {
  const items = entities
    .filter(e => e.category?.toLowerCase() === category)
    .map(e => e.text?.trim())
    .filter(Boolean);
  return items;
}

module.exports = {
  STAGES,
  TOTAL_STAGES,
  STAGE_INDEX,
  STAGE_QUESTIONS,
  STAGE_LABELS,
  getStageName,
  isComplete,
  getQuestion,
  needsProfileConfirm,
  isNoneAnswer,
  parseListFromEntities,
};
