
import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.API_PREFIX = '/api/v1';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';

process.env.JWT_ACCESS_SECRET =
  'test-access-secret-at-least-32-characters-long';

process.env.JWT_REFRESH_SECRET =
  'test-refresh-secret-at-least-32-characters-long';

const testUri = process.env.MONGODB_TEST_URI;

if (!testUri) {
  throw new Error('MONGODB_TEST_URI is missing from .env');
}

const parsedUri = new URL(testUri);

if (parsedUri.pathname !== '/styleluxe_test') {
  throw new Error('Tests can only use styleluxe_test database');
}

if (testUri === process.env.MONGODB_URI) {
  throw new Error('Test and development database URIs must differ');
}

process.env.MONGODB_URI = testUri;

export async function connectTestDatabase() {
  await mongoose.connect(testUri, {
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 10000
  });

  if (mongoose.connection.db.databaseName !== 'styleluxe_test') {
    await mongoose.disconnect();
    throw new Error('Connected to an unexpected database');
  }

  console.log('Test database connected');
}

export async function disconnectTestDatabase() {
  await mongoose.disconnect();
}
