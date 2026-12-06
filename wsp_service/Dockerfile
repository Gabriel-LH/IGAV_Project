FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY index.js pdfReceipt.js ./

EXPOSE 5001

CMD ["node", "index.js"]
