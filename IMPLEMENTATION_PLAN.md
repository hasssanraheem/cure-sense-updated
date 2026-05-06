# CureSense — Implementation Plan

## Architecture Overview

```
curesense/
├── docker-compose.yml          ← spins up everything
├── backend/                    ← Node.js API (all business logic + auth)
├── ml/                         ← Python AI microservices
├── web/                        ← React (doctor + admin dashboards)
└── mobile/                     ← React Native (patient app)
```

**Rule:** Node.js backend is the single entry point for all clients. ML services are internal — never called directly by frontend. Backend calls ML services over HTTP internally.

---

## Auth Strategy (Single, Works for Web + Mobile)

- **JWT stateless auth** — no sessions, no cookies
- Access token: 15 min | Refresh token: 7 days
- Both tokens sent in JSON response body
- Clients send: `Authorization: Bearer <access_token>` on every request
- Refresh token stored in MongoDB User document (invalidated on logout)
- Works identically for React Native and React web — same endpoints, same headers

---

## Full Project Structure

```
curesense/
├── docker-compose.yml
│
├── backend/
│   ├── src/
│   │   ├── modules/
│   │   │   ├── user/               ← Module 1
│   │   │   │   ├── user.model.js
│   │   │   │   ├── user.service.js
│   │   │   │   ├── user.controller.js
│   │   │   │   ├── user.routes.js
│   │   │   │   └── user.validation.js
│   │   │   ├── dialogue/           ← Module 2
│   │   │   │   ├── dialogue.model.js
│   │   │   │   ├── dialogue.service.js
│   │   │   │   ├── dialogue.controller.js
│   │   │   │   └── dialogue.routes.js
│   │   │   ├── ehr/                ← Module 5
│   │   │   │   ├── ehr.model.js
│   │   │   │   ├── ehr.service.js
│   │   │   │   ├── ehr.controller.js
│   │   │   │   └── ehr.routes.js
│   │   │   └── recommendation/     ← Module 8
│   │   │       ├── recommendation.service.js
│   │   │       ├── recommendation.controller.js
│   │   │       └── recommendation.routes.js
│   │   ├── middleware/
│   │   │   ├── auth.js             ← JWT verify (shared by all modules)
│   │   │   └── rbac.js             ← role gate: allow('patient'), allow('doctor','admin')
│   │   ├── config/
│   │   │   └── db.js               ← Mongoose connect
│   │   ├── utils/
│   │   │   ├── tokens.js           ← sign/verify access + refresh tokens
│   │   │   └── mlClient.js         ← HTTP client to call Python services
│   │   └── app.js                  ← Express setup, mount all routes
│   ├── index.js                    ← start server
│   ├── .env.example
│   └── Dockerfile
│
├── ml/
│   ├── semantics/                  ← Module 3: Medical NLP
│   │   ├── app.py                  ← FastAPI service
│   │   ├── pipeline.py             ← spaCy + HuggingFace extraction
│   │   ├── requirements.txt
│   │   └── Dockerfile
│   ├── image/                      ← Module 4: Image Interpretation
│   │   ├── app.py
│   │   ├── model.py                ← CNN inference (TensorFlow/PyTorch)
│   │   ├── requirements.txt
│   │   └── Dockerfile
│   ├── diagnostic/                 ← Module 6: Predictive Diagnostic
│   │   ├── app.py
│   │   ├── predictor.py            ← ML model inference
│   │   ├── requirements.txt
│   │   └── Dockerfile
│   └── rag/                        ← Module 7: Knowledge Retrieval
│       ├── app.py
│       ├── chain.py                ← LangChain RAG pipeline
│       ├── requirements.txt
│       └── Dockerfile
│
├── web/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── auth/               ← Login (doctor/admin)
│   │   │   ├── doctor/             ← Patient EHR review, AI diagnosis review
│   │   │   └── admin/              ← User management, doctor approval
│   │   ├── components/
│   │   ├── hooks/
│   │   │   └── useAuth.js
│   │   ├── services/
│   │   │   └── api.js              ← Axios instance with auto token refresh
│   │   └── App.jsx
│   └── package.json
│
└── mobile/
    ├── src/
    │   ├── screens/
    │   │   ├── auth/               ← Register, Login (patient)
    │   │   ├── patient/            ← Portal, Diagnosis, EHR, History
    │   │   └── shared/             ← Loading, Error screens
    │   ├── components/
    │   ├── hooks/
    │   │   └── useAuth.js
    │   ├── services/
    │   │   └── api.js              ← Same Axios pattern as web
    │   └── App.jsx
    └── package.json
```

---

## MongoDB Collections

```
users               ← auth + embedded profile
interaction_history ← user actions log
conversations       ← Module 2: dialogue sessions
ehrs                ← Module 5: electronic health records
```

### User Document
```js
{
  email, password,            // auth
  role,                       // 'patient' | 'doctor' | 'admin'
  isActive, isApproved,       // isApproved only relevant for doctors
  refreshToken,               // stored for logout invalidation
  profile: {
    firstName, lastName, phone, dateOfBirth, gender, address,
    bloodType, emergencyContact, allergies[], medications[]
  },
  createdAt, updatedAt
}
```

---

## Module-by-Module Plan

---

### Module 1 — User Management (Node.js)
**Status: Implement first**

| Endpoint | Description |
|---|---|
| POST /api/v1/auth/register | Create account |
| POST /api/v1/auth/login | Login (all roles) |
| POST /api/v1/auth/logout | Invalidate refresh token |
| POST /api/v1/auth/refresh | Get new access token |
| POST /api/v1/auth/forgot-password | Send reset email |
| POST /api/v1/auth/reset-password | Reset with token |
| GET /api/v1/users/me | Own profile |
| PUT /api/v1/users/me | Update demographics |
| PUT /api/v1/users/me/password | Change password |
| GET /api/v1/users/me/history | Interaction history |
| GET /api/v1/users | Admin: list users |
| PUT /api/v1/users/:id/status | Admin: approve/deactivate |
| DELETE /api/v1/users/:id | Admin: delete user |

---

### Module 2 — Intelligent Clinical Dialogue (Node.js + Python)
**Status: Implement after Module 1**

Flow: Patient sends message → backend saves to conversation → calls `ml/semantics` to extract entities → calls `ml/rag` to get follow-up question → returns response to patient.

| Endpoint | Description |
|---|---|
| POST /api/v1/dialogue/start | Start new conversation session |
| POST /api/v1/dialogue/:id/message | Send message, get AI response |
| GET /api/v1/dialogue/:id | Get full conversation |
| POST /api/v1/dialogue/:id/end | End session, trigger EHR update |

**Conversation document:**
```js
{ userId, sessionId, messages: [{ role, content, timestamp }], status, extractedSymptoms, createdAt }
```

---

### Module 3 — Medical Semantics Extraction (Python / FastAPI)
**Status: Needs ML models — implement skeleton, fill in when models ready**

Internal service, called by backend only.

| Endpoint (internal) | Description |
|---|---|
| POST /extract | Extract symptoms, entities, negations from text |

**Input:** `{ text: "I have a fever and no cough for 3 days" }`
**Output:** `{ symptoms: [...], negations: [...], duration: "3 days", severity: null }`

Tools: spaCy + scispaCy model (en_core_sci_md), HuggingFace biomedical NER model.

---

### Module 4 — Clinical Image Interpretation (Python / FastAPI)
**Status: Needs CNN models — implement skeleton, fill in when models ready**

Internal service, called by backend only.

| Endpoint (internal) | Description |
|---|---|
| POST /analyze | Analyze uploaded medical image |

**Input:** image file + type (xray/mri/ct)
**Output:** `{ findings: [...], confidence: 0.87, abnormalities: [...] }`

Tools: TensorFlow/PyTorch CNN (pre-trained chest X-ray model as starting point), OpenCV preprocessing.

---

### Module 5 — AI-Based EHR (Node.js)
**Status: Implement after Module 2**

EHR is auto-created when a dialogue session ends. Doctors can view and add notes.

| Endpoint | Description |
|---|---|
| GET /api/v1/ehr/me | Patient: own EHR |
| GET /api/v1/ehr/:userId | Doctor/Admin: view any patient EHR |
| POST /api/v1/ehr/:userId/note | Doctor: add clinical note |
| GET /api/v1/ehr/:userId/reports | List uploaded reports |
| POST /api/v1/ehr/:userId/report | Upload medical file |

**EHR document:**
```js
{ userId, sessions: [], uploadedFiles: [], doctorNotes: [], summary: "", riskFlags: [], updatedAt }
```

---

### Module 6 — Predictive Diagnostic (Python / FastAPI)
**Status: Needs ML models — implement skeleton, fill in when models ready**

Internal service. Called by backend after semantics extraction.

| Endpoint (internal) | Description |
|---|---|
| POST /predict | Return ranked disease predictions |

**Input:** `{ symptoms: [...], history: {...} }`
**Output:** `{ conditions: [{ name, probability, matchingSymptoms }], urgencyFlag: false }`

---

### Module 7 — Medical Knowledge Retrieval / RAG (Python / FastAPI)
**Status: Needs vector store + documents — implement skeleton, fill in when ready**

Internal service. Called by backend to get evidence-based follow-up questions and recommendations.

| Endpoint (internal) | Description |
|---|---|
| POST /query | RAG query against medical knowledge base |
| POST /followup | Generate next follow-up question |

Tools: LangChain + FAISS vector store (or ChromaDB) + HuggingFace embeddings + local LLM or OpenAI.

---

### Module 8 — Recommendation & Advisory (Node.js orchestrator)
**Status: Implement after Modules 3, 6, 7 are working**

This module is an orchestrator — it calls ml/diagnostic + ml/rag and formats the final output for the patient.

| Endpoint | Description |
|---|---|
| POST /api/v1/recommend | Generate recommendations for a session |
| GET /api/v1/recommend/:sessionId | Get saved recommendations |
| POST /api/v1/recommend/:sessionId/send-to-doctor | Forward AI report to doctor |

---

## Docker Compose Plan

```yaml
services:
  mongo:        # MongoDB
  backend:      # Node.js API  (depends: mongo)
  ml-semantics: # FastAPI Module 3  (depends: -)
  ml-image:     # FastAPI Module 4  (depends: -)
  ml-diagnostic:# FastAPI Module 6  (depends: -)
  ml-rag:       # FastAPI Module 7  (depends: -)
```

ML services are CPU-only by default. GPU override possible later.

---

## Implementation Order

| Phase | What | Why |
|---|---|---|
| 1 | Module 1 (User Management) | Foundation — auth needed by everything |
| 2 | Module 5 (EHR) + MongoDB schemas | Core data layer |
| 3 | Module 2 (Dialogue) skeleton | Conversation flow without ML |
| 4 | Module 3 (Semantics) Python service | Plug into dialogue |
| 5 | Module 6 (Diagnostic) Python service | Needs models — you provide |
| 6 | Module 7 (RAG) Python service | Needs vector store + docs |
| 7 | Module 4 (Image) Python service | Needs CNN models — you provide |
| 8 | Module 8 (Recommendation) | Wires everything together |
| 9 | Web (React) | Doctor + admin UI |
| 10 | Mobile (React Native) | Patient UI |

---

## Notes

- All ML services expose FastAPI with `/health` endpoint — backend checks health before calling
- File uploads go to local volume (Docker) for now, S3 later
- Password reset emails use Nodemailer with Gmail SMTP for now
- No Redis needed — refresh token stored in MongoDB is sufficient for this scale