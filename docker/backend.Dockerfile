FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY backend/package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application files
COPY backend/ .

# Create logs directory
RUN mkdir -p logs

# Set user
USER node

# Expose port
EXPOSE 3001

# Start application
CMD ["node", "index.js"]