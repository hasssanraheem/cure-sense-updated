'use strict';

const Groq = require('groq-sdk');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

const FALLBACK_QUESTIONS = {
  symptoms:         'What symptoms are you experiencing?',
  severity:         'On a scale of 1 to 10, how severe is it?',
  duration:         'How long have you had these symptoms?',
  medicationDosage: 'Are you taking any medications or specific dosages?',
  context:          'When or where do the symptoms tend to occur?',
};

/**
 * Strip reasoning/thinking text and return only the final question.
 * Some LLM outputs prefix the answer with explanation sentences.
 */
function cleanQuestion(raw) {
  let text = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '') // remove DeepSeek-style think blocks
    .replace(/\*\*.*?\*\*/g, '')               // remove bold markdown
    .trim();

  // Split into sentences and find the last one ending with '?'
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);

  const question = [...sentences].reverse().find(s => s.endsWith('?'));
  if (question) return question;

  // Fallback: return the last non-empty line
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  return lines[lines.length - 1] || text;
}

function summariseEntities(extractedEntities) {
  if (!extractedEntities?.length) return 'None yet.';
  const byCategory = {};
  for (const e of extractedEntities) {
    (byCategory[e.category] = byCategory[e.category] || []).push(e.text);
  }
  return Object.entries(byCategory)
    .map(([cat, items]) => `${cat}: ${items.join(', ')}`)
    .join(' | ');
}

/**
 * Generate a single follow-up question targeting the next missing clinical element.
 * @param {object[]} conversationLog    Full conversation log from the session
 * @param {object[]} extractedEntities  All entities extracted so far
 * @param {string}   nextClinicalElement  The gap to fill (e.g. "duration")
 * @returns {Promise<string>} The question to ask the patient
 */
async function generateQuestion(conversationLog, extractedEntities, nextClinicalElement) {
  const recentLog = (conversationLog || [])
    .slice(-5)
    .map(m => `${m.role}: ${m.content}`)
    .join('\n');

  const systemPrompt =
    'You are a clinical intake assistant conducting a brief diagnostic interview.\n' +
    'STRICT RULES — violating any rule is not allowed:\n' +
    '1. Ask EXACTLY ONE question per turn. Never combine two questions.\n' +
    '2. Never repeat a question already present in the conversation history.\n' +
    '3. Only ask about these five categories: symptoms, severity, duration, medication dosage, context. Ask nothing outside them.\n' +
    '4. When the patient uses a negation ("no fever", "I don\'t have X", "none", "nothing"), acknowledge it in one word ("Understood." or "Noted.") then immediately ask about the next uncollected category.\n' +
    '5. Keep every question under 15 words. Plain, conversational language only.\n' +
    '6. Output the question only. No greetings, no explanations, no filler.';

  const userPrompt =
    `Conversation so far:\n${recentLog || 'No messages yet.'}\n\n` +
    `Already extracted: ${summariseEntities(extractedEntities)}\n\n` +
    `Next clinical element needed: ${nextClinicalElement}\n\n` +
    'Ask one question to collect this information.';

  try {
    const completion = await groq.chat.completions.create({
      model:      MODEL,
      max_tokens: 100,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt },
      ],
    });
    return completion.choices[0].message.content.trim();
  } catch (err) {
    console.error(`[GROQ-CLIENT] generateQuestion failed — ${err.message}`);
    return FALLBACK_QUESTIONS[nextClinicalElement] || 'Can you tell me more about how you are feeling?';
  }
}

/**
 * Generate a structured clinical summary note from a completed session.
 * @param {object} session  Full DialogueSession document
 * @returns {Promise<string>} Formatted clinical assessment note
 */
async function generateClinicalSummary(session) {
  const entitySummary = summariseEntities(session.extractedEntities);

  const conversationText = (session.conversationLog || [])
    .map(m => `${m.role.toUpperCase()}: ${m.content}`)
    .join('\n');

  const prompt =
    'You are a clinical documentation assistant. Based on the following diagnostic interview, ' +
    'write a structured clinical assessment note.\n\n' +
    'Include these sections: Chief Complaint, History of Present Illness, ' +
    'Aggravating/Relieving Factors, Current Medications, Past Medical History, ' +
    'Family History, Lifestyle Factors, and Clinical Impression.\n\n' +
    `Extracted clinical entities:\n${entitySummary}\n\n` +
    `Full conversation:\n${conversationText}\n\n` +
    'Write the clinical note now:';

  try {
    const completion = await groq.chat.completions.create({
      model:      MODEL,
      max_tokens: 1024,
      messages: [
        { role: 'user', content: prompt },
      ],
    });
    return completion.choices[0].message.content.trim();
  } catch (err) {
    console.error(`[GROQ-CLIENT] generateClinicalSummary failed — ${err.message}`);
    return 'Clinical summary could not be generated at this time.';
  }
}

/**
 * Generate a structured clinical report from a completed 5-stage interview.
 * @param {object} interviewData  { symptom, severity, duration, medications, allergies }
 * @returns {Promise<{ summary, riskLevel, recommendations }>}
 */
async function generateClinicalReport(interviewData) {
  const d = interviewData;

  const prompt =
    'You are a clinical documentation assistant. Based on this patient interview, ' +
    'generate a structured JSON report.\n\n' +
    `Symptoms:    ${d.symptom?.answer     ?? 'Not provided'}\n` +
    `Severity:    ${d.severity?.answer    ?? 'Not provided'} / 10\n` +
    `Duration:    ${d.duration?.answer    ?? 'Not provided'}\n` +
    `Medications: ${d.medications?.answer ?? 'None'}\n` +
    `Allergies:   ${d.allergies?.answer   ?? 'None'}\n\n` +
    'Respond with ONLY valid JSON in this exact shape:\n' +
    '{\n' +
    '  "summary": "one concise paragraph clinical summary",\n' +
    '  "riskLevel": "low or medium or high",\n' +
    '  "recommendations": ["recommendation 1", "recommendation 2"]\n' +
    '}';

  try {
    const completion = await groq.chat.completions.create({
      model:      MODEL,
      max_tokens: 600,
      messages:   [{ role: 'user', content: prompt }],
    });
    const raw = completion.choices[0].message.content.trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in response');
    return JSON.parse(jsonMatch[0]);
  } catch (err) {
    console.error(`[GROQ-CLIENT] generateClinicalReport failed — ${err.message}`);
    return {
      summary:
        `Patient presented with ${d.symptom?.answer ?? 'unspecified symptoms'} ` +
        `(severity ${d.severity?.answer ?? 'N/A'}/10) lasting ${d.duration?.answer ?? 'unknown duration'}. ` +
        `Medications: ${d.medications?.answer ?? 'none'}. ` +
        `Allergies: ${d.allergies?.answer ?? 'none'}.`,
      riskLevel: 'medium',
      recommendations: [
        'Follow up with your healthcare provider.',
        'Monitor symptoms and seek immediate care if they worsen.',
      ],
    };
  }
}

/**
 * Dynamically generate the next clinical question based on full conversation history.
 * Used by the clinical (mobile) interview flow.
 * @param {object[]} chatHistory  Array of { role, text } from ClinicalSession
 * @returns {Promise<string>} The next question to ask
 */
async function generateDynamicClinicalQuestion(chatHistory) {
  const conversationText = (chatHistory || [])
    .map(m => `${m.role === 'user' ? 'Patient' : 'Doctor'}: ${m.text}`)
    .join('\n');

  const systemPrompt =
    'You are a clinical intake assistant conducting a structured diagnostic interview.\n\n' +
    'COVERAGE STRATEGY — follow this order strictly:\n' +
    '1. The patient may mention multiple symptoms (e.g. stomach pain, fever, headache).\n' +
    '   You MUST cover EVERY symptom before moving on.\n' +
    '   For each symptom, collect: duration, severity (1-10), character (sharp/dull/burning/etc.), and any triggers.\n' +
    '2. Once all mentioned symptoms have been explored, ask about:\n' +
    '   - Any other symptoms not yet mentioned\n' +
    '   - Current medications and dosages\n' +
    '   - Drug or food allergies\n\n' +
    'RULES — never violate these:\n' +
    '1. Ask EXACTLY ONE question per turn — never combine two questions.\n' +
    '2. Never repeat a question already in the conversation.\n' +
    '3. Look at what has already been covered; fill the most important gap next.\n' +
    '4. Keep every question under 20 words. Plain, conversational language.\n' +
    '5. Output ONLY the question — no preamble, no reasoning, no acknowledgment, no filler.\n' +
    '6. Do NOT explain your reasoning. Do NOT start with words like "Based on", "Since", "I see", "Looking at".';

  const userPrompt =
    `Conversation so far:\n${conversationText}\n\n` +
    'Output the single most important follow-up question. Nothing else.';

  try {
    const completion = await groq.chat.completions.create({
      model:      MODEL,
      max_tokens: 60,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt },
      ],
    });
    return cleanQuestion(completion.choices[0].message.content);
  } catch (err) {
    console.error(`[GROQ-CLIENT] generateDynamicClinicalQuestion failed — ${err.message}`);
    return 'Can you describe your symptoms in more detail?';
  }
}

/**
 * Generate a structured clinical report from the full chat history.
 * Used when the dynamic interview completes (after MAX_TURNS).
 * @param {object[]} chatHistory  Array of { role, text } from ClinicalSession
 * @returns {Promise<{ summary, riskLevel, recommendations }>}
 */
async function generateReportFromHistory(chatHistory) {
  const conversationText = (chatHistory || [])
    .map(m => `${m.role === 'user' ? 'Patient' : 'Doctor'}: ${m.text}`)
    .join('\n');

  const prompt =
    'You are a clinical documentation assistant. Based on this patient diagnostic interview, ' +
    'generate a structured JSON report.\n\n' +
    `Interview:\n${conversationText}\n\n` +
    'Respond with ONLY valid JSON in this exact shape:\n' +
    '{\n' +
    '  "summary": "one concise paragraph clinical summary",\n' +
    '  "riskLevel": "low or medium or high",\n' +
    '  "recommendations": ["recommendation 1", "recommendation 2"]\n' +
    '}';

  try {
    const completion = await groq.chat.completions.create({
      model:      MODEL,
      max_tokens: 600,
      messages:   [{ role: 'user', content: prompt }],
    });
    const raw = completion.choices[0].message.content.trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON in response');
    return JSON.parse(jsonMatch[0]);
  } catch (err) {
    console.error(`[GROQ-CLIENT] generateReportFromHistory failed — ${err.message}`);
    return {
      summary:         'Clinical assessment based on diagnostic interview.',
      riskLevel:       'medium',
      recommendations: [
        'Follow up with your healthcare provider.',
        'Monitor symptoms and seek immediate care if they worsen.',
      ],
    };
  }
}

module.exports = {
  generateQuestion,
  generateClinicalSummary,
  generateClinicalReport,
  generateDynamicClinicalQuestion,
  generateReportFromHistory,
};
