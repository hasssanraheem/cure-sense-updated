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

# Pre-download the Whisper medium model into the image layer so the container
# starts instantly with no cold-start download. This layer is Docker-cached and
# only re-runs when package.json or warmup.js changes.
COPY warmup.js ./
RUN node warmup.js

COPY . .

EXPOSE 45054

CMD ["node", "transcription-service.js"]
