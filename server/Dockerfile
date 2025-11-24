# Build stage
FROM node:18-slim as builder

WORKDIR /app

COPY package*.json ./
# Install all dependencies (including devDependencies for tsc)
RUN npm ci

COPY . .

# Build TypeScript
RUN npm run build

# Production stage
FROM node:18-slim

WORKDIR /app

COPY package*.json ./
# Install only production dependencies
RUN npm ci --only=production

# Copy built files from builder
COPY --from=builder /app/dist ./dist

# Expose port
EXPOSE 8080

# Start the server
CMD ["node", "dist/server.js"]
