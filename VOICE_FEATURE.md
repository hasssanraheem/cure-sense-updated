# CureSense — Voice Transcription Feature

End-to-end Urdu speech → English text pipeline for the doctor consultation view.

---

## What Was Built and Why

Doctors at CureSense conduct consultations where patients speak in Urdu. Manually transcribing those notes is slow and error-prone. This feature lets a doctor click a record button, speak (or hold the phone to the patient), and get an editable English clinical note in seconds.

**Two-step pipeline (why two steps):**

| Step | What happens | Why not one step |
|---|---|---|
| 1 — `recognize()` with `language:'ur'` | Whisper transcribes audio → Urdu text + word-level timestamps | Produces the original Urdu for the patient's record |
| 2a — `translateText(urduText, {targetLanguage:'en'})` | Echogarden text-to-text translation → English | Cleaner output than asking Whisper to do both at once |
| 2b — Fallback `recognize()` with `task:'translate'` | Whisper translates audio → English directly | Runs only if step 2a fails (model unavailable, API mismatch) |

---

## New Files

```
transcriber/
├── transcription-service.js   # WebSocket server — two-step Urdu→English pipeline
├── package.json               # type:module, echogarden + ws
├── Dockerfile                 # node:20-slim + ffmpeg + python3 + build-essential
├── .dockerignore
└── .env.example

backend/src/
├── services/
│   └── transcription.client.js   # Singleton WS client — exponential backoff, request map
├── routes/
│   └── voice.routes.js           # POST /api/v1/voice/transcribe — multer + auth
└── controllers/
    └── voice.controller.js       # ffmpeg → 16 kHz WAV → transcriptionClient.transcribe()

web/src/components/
├── VoiceRecorder.jsx             # Browser MediaRecorder → fetch → display result
└── VoiceRecorder.test.jsx        # 3 Vitest/RTL tests
```

---

## How to Run

```bash
# From project root — builds all images including transcriber
docker-compose up -d --build

# Follow transcriber logs (model download progress prints here)
docker logs -f curesense-transcriber
```

The transcriber starts on **port 45054** inside the `curesense-network` Docker bridge. The backend reaches it at `ws://transcriber:45054`.

---

## First-Boot Warning — Whisper Model Download

On the very first request, Echogarden downloads the **Whisper `large` model (~3 GB)** from Hugging Face. This happens automatically and is cached to the `transcriber_models` Docker named volume (`/root/.cache/echogarden`). Subsequent container restarts reuse the cached weights instantly.

- `start_period: 120s` in the healthcheck gives the container time on first boot.
- If the first request times out, just retry — the model is being fetched in the background.
- To pre-warm without a real request: `docker exec curesense-transcriber node -e "import('echogarden').then(e=>e.recognize(Buffer.alloc(1000),'wav',{engine:'whisper',whisper:{model:'large',language:'ur'}})).catch(()=>{})"` (this will fail on bad audio but will trigger the download).

---

## API Reference

### `POST /api/v1/voice/transcribe`

Requires a valid JWT (`Authorization: Bearer <token>`).

**Request** — `multipart/form-data`

| Field | Type | Description |
|---|---|---|
| `audio` | File | Audio file. Accepted: `mp3`, `wav`, `m4a`, `webm`. Max 25 MB. |

**Response** — `application/json`

```jsonc
{
  "success": true,
  "englishText": "I have had a headache for three days.",
  "urduText": "مجھے تین دنوں سے سر درد ہے۔",
  "processingTime": 4821,          // ms — total pipeline time
  "methodUsed": "two-step: whisper-ur + translateText",
  "wordTimestamps": [
    { "word": "مجھے", "start": 0.0, "end": 0.44 },
    { "word": "تین",  "start": 0.5, "end": 0.72 }
    // …
  ]
}
```

**Error response**

```jsonc
{
  "success": false,
  "error": "Transcription service is not connected"
}
```

Common error strings:

| Error | Cause |
|---|---|
| `Transcription service is not connected` | Backend WS client hasn't connected to transcriber yet — wait a few seconds and retry |
| `Transcription request timed out after 65000ms` | Transcriber took >65 s — likely the Whisper model is still loading on first boot |
| `Unsupported audio format "…"` | File extension not in mp3/wav/m4a/webm |
| `No audio file provided` | `audio` field missing from the form |

---

## VoiceRecorder Component

**Location:** `web/src/components/VoiceRecorder.jsx`

**Props**

| Prop | Type | Default | Description |
|---|---|---|---|
| `onTranscriptionComplete` | `(englishText: string) => void` | — | Called with the English result after a successful transcription |
| `maxDuration` | `number` | `60` | Maximum recording length in seconds; recording auto-stops at this limit |

**Basic usage**

```jsx
import VoiceRecorder from '../components/VoiceRecorder';

function ConsultationPanel() {
  const [note, setNote] = useState('');

  return (
    <VoiceRecorder
      maxDuration={60}
      onTranscriptionComplete={(text) => {
        setNote(text);
        // pipe into NLP / diagnosis pipeline here
      }}
    />
  );
}
```

**State machine**

```
idle → requesting-permission → ready → recording → processing → done
                                                               ↘ error
```

The component is self-contained: it handles mic permissions, MediaRecorder lifecycle, upload, and result display internally. The parent only needs to handle `onTranscriptionComplete`.

---

## Troubleshooting

**Whisper model download times out on first request**
- The `large` model is ~3 GB. On a slow connection this can take 5–15 minutes.
- The backend's WS client will retry the request with a 65-second timeout; it will fail, but the download continues.
- Monitor: `docker logs -f curesense-transcriber | grep -i download`
- Fix: just retry the request once logs show `Model warm`.

**ffmpeg not found inside the transcriber container**
- Verify the Dockerfile uses `node:20-slim` (not alpine) and installs `ffmpeg` via `apt-get`.
- Check: `docker exec curesense-transcriber ffmpeg -version`

**ffmpeg not found on the backend host (local dev without Docker)**
- The backend controller calls `fluent-ffmpeg` which needs a system ffmpeg.
- `ffmpeg-static` is in `backend/package.json` and provides a bundled binary — no system install needed.

**WebSocket reconnect loop in backend logs**
```
[TRANSCRIPTION-CLIENT] [WARN] Disconnected — code: 1006
[TRANSCRIPTION-CLIENT] [INFO] Reconnect in 1s …
```
- The transcriber container is still starting up. Backoff caps at 30 s. Wait for `[INFO] Connected` to appear.
- `docker ps` → check transcriber health status.

**`MediaRecorder` not supported (browser console error)**
- Required: Chrome 49+, Firefox 25+, Edge 79+, Safari 14.1+.
- Fallback: the component shows an error state with the browser's message. Safari requires `audio/mp4` instead of `audio/webm`; the component auto-negotiates the best supported MIME type via `MediaRecorder.isTypeSupported()`.

**Permission denied error in VoiceRecorder**
- User clicked "Block" on the microphone prompt.
- Fix: site settings → reset microphone permission → reload page.
