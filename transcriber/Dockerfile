FROM node:20-slim

# ffmpeg      — audio format conversion (WAV re-encoding to 16 kHz mono)
# python3     — required by some echogarden native module build scripts
# build-essential — gcc/g++/make needed to compile native Node addons
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg \
      python3 \
      build-essential \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install && \
    # echogarden v1.x has a case-sensitivity bug on Linux: package.json declares
    # main as ./dist/API/API.js (uppercase) but the actual directory is dist/api/.
    # macOS silently ignores the mismatch; Linux doesn't. Fix with a symlink.
    ln -s api /app/node_modules/echogarden/dist/API

COPY . .

EXPOSE 45054

# Echogarden downloads Whisper model weights to /root/.cache/echogarden on first use.
# Mount a named volume at that path (see docker-compose.yml: transcriber_models)
# so the multi-GB models survive container restarts and re-deploys.

CMD ["node", "transcription-service.js"]
