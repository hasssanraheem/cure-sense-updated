'use strict';

const axios = require('axios');

const NLP_URL              = process.env.NLP_SERVICE_URL    || 'http://localhost:5001';
const NLP_PROCESS_ENDPOINT = process.env.NLP_PROCESS_ENDPOINT || '/process';

function log(level, msg) {
  console.log(`[${new Date().toISOString()}] [NLP-CLIENT] [${level}] ${msg}`);
}

/**
 * Extract clinical entities from patient text via GLiNER on Kaggle.
 * @param {string} text
 * @returns {Promise<object>} response.data from the NLP service
 */
const CLINICAL_LABELS = [
  'symptom', 'severity', 'duration', 'medication dosage', 'context',
];

function mergeAdjacentSameLabel(entities) {
  if (entities.length <= 1) return entities;

  // Separate entities that have position info from those that don't
  const withPos    = entities.filter(e => e.start != null && e.end != null);
  const withoutPos = entities.filter(e => e.start == null || e.end == null);

  if (!withPos.length) return entities;

  const sorted = [...withPos].sort((a, b) => a.start - b.start);
  const merged = [];
  let cur = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const next = sorted[i];
    // Merge if same label and the gap between them is ≤ 2 chars (space / hyphen)
    if (cur.label === next.label && (next.start - cur.end) <= 2) {
      cur = {
        ...cur,
        text:  cur.text + ' ' + next.text,
        end:   next.end,
        score: Math.max(cur.score, next.score),
      };
    } else {
      merged.push(cur);
      cur = next;
    }
  }
  merged.push(cur);

  return [...merged, ...withoutPos];
}

function normalizeEntities(raw) {
  const arr = Array.isArray(raw) ? raw : [];
  const normalized = arr.map(e => ({
    text:  e.text  || e.span  || e.entity || e.word  || '',
    label: e.label || e.category || e.type  || e.entity_type || '',
    score: e.score ?? e.confidence ?? 1,
    start: e.start ?? e.begin ?? null,
    end:   e.end   ?? null,
  })).filter(e => e.text && e.label);

  return mergeAdjacentSameLabel(normalized);
}

async function extractEntities(text, labels = CLINICAL_LABELS) {
  try {
    const payload = { text, labels };
    log('INFO', `POST ${NLP_URL}${NLP_PROCESS_ENDPOINT} — text: "${text.slice(0, 80)}"`);

    const { data } = await axios.post(
      `${NLP_URL}${NLP_PROCESS_ENDPOINT}`,
      payload,
      { timeout: 30_000 },
    );

    log('INFO', `RAW response: ${JSON.stringify(data).slice(0, 500)}`);

    // Support multiple response shapes from different Flask server implementations
    const rawEntities =
      data.entities           ??   // { entities: [...] }
      data.data?.entities     ??   // { data: { entities: [...] } }
      data.results            ??   // { results: [...] }
      (Array.isArray(data) ? data : []);  // bare array

    return { success: true, entities: normalizeEntities(rawEntities) };
  } catch (err) {
    log('ERROR', `extractEntities failed — ${err.message}`);
    return { success: false, entities: [] };
  }
}

/**
 * Spell-check and normalise patient input before NLP extraction.
 * @param {string} text
 * @returns {Promise<object>} response.data from the NLP service
 */
async function spellCheck(text) {
  try {
    const { data } = await axios.post(
      `${NLP_URL}/spell-check`,
      { text },
      { timeout: 30_000 },
    );
    return data;
  } catch (err) {
    log('ERROR', `spellCheck failed — ${err.message}`);
    return { success: false, entities: [], correctedText: text };
  }
}

/**
 * Called once at startup to confirm the NLP service is reachable.
 * Never throws — logs the outcome and continues.
 */
async function checkNlpHealth() {
  try {
    const { data } = await axios.get(`${NLP_URL}/health`, { timeout: 10_000 });
    log('INFO', `NLP service reachable — status: ${JSON.stringify(data)}`);
  } catch (err) {
    log('ERROR', `NLP service not reachable at ${NLP_URL} — ${err.message}`);
    log('ERROR', 'Entity extraction will be skipped until the service is available.');
  }
}

module.exports = { extractEntities, spellCheck, checkNlpHealth };
