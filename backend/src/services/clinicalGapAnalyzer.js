'use strict';

const PRIORITY_ORDER = [
  'symptoms',
  'severity',
  'duration',
  'medicationDosage',
  'context',
];

// GLiNER entity label → clinicalElementsCollected key
const CATEGORY_MAP = {
  'symptom':          'symptoms',
  'severity':         'severity',
  'duration':         'duration',
  'medication dosage':'medicationDosage',
  'context':          'context',
};

/**
 * Returns the next uncollected clinical element by priority, or null if all done.
 * @param {object} clinicalElementsCollected
 * @returns {string|null}
 */
function analyzeGaps(clinicalElementsCollected) {
  for (const element of PRIORITY_ORDER) {
    if (!clinicalElementsCollected[element]) return element;
  }
  return null;
}

/**
 * Merges two entity arrays. Newer entity (from newEntities) wins on duplicate text.
 * @param {object[]} existingEntities
 * @param {object[]} newEntities
 * @returns {object[]}
 */
function mergeEntities(existingEntities, newEntities) {
  const map = new Map();
  for (const entity of existingEntities) map.set(entity.text, entity);
  for (const entity of newEntities)      map.set(entity.text, entity);
  return Array.from(map.values());
}

/**
 * Maps extracted entity categories onto clinicalElementsCollected booleans.
 * @param {object[]} entities
 * @param {object}   currentStatus  Current clinicalElementsCollected object
 * @returns {object} Updated clinicalElementsCollected
 */
function mapEntitiesToClinical(entities, currentStatus) {
  const updated = { ...currentStatus };
  for (const entity of entities) {
    const key = CATEGORY_MAP[entity.category?.toLowerCase()];
    if (key) updated[key] = true;
  }
  return updated;
}

/**
 * Returns true when every clinical element has been collected.
 * @param {object} clinicalElementsCollected
 * @returns {boolean}
 */
function isSessionComplete(clinicalElementsCollected) {
  return PRIORITY_ORDER.every(el => clinicalElementsCollected[el] === true);
}

/**
 * Returns 0–100 representing how many elements have been collected.
 * @param {object} clinicalElementsCollected
 * @returns {number}
 */
function getCompletionPercentage(clinicalElementsCollected) {
  const collected = PRIORITY_ORDER.filter(el => clinicalElementsCollected[el] === true).length;
  return Math.round((collected / PRIORITY_ORDER.length) * 100);
}

module.exports = {
  analyzeGaps,
  mergeEntities,
  mapEntitiesToClinical,
  isSessionComplete,
  getCompletionPercentage,
};
