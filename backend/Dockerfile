FROM node:20-alpine
# ffmpeg required by voice.controller.js for audio conversion (16kHz mono WAV)
RUN apk add --no-cache ffmpeg
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
EXPOSE 5000
CMD ["node", "index.js"]