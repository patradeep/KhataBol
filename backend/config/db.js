import mongoose from 'mongoose';
import { seedDatabaseIfEmpty } from '../seed.js';

export async function connectDatabase(mongoUri) {
  const maxAttempts = 8;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await mongoose.connect(mongoUri);
      console.log(`Connected to MongoDB: ${mongoUri}`);
      await seedDatabaseIfEmpty();
      return;
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      console.warn(
        `MongoDB connection attempt ${attempt}/${maxAttempts} failed, retrying in 2s...`
      );
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
