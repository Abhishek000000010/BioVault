import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI;
let hasLoggedFallback = false;

mongoose.set('bufferCommands', false);

export async function connectToDatabase() {
  if (mongoose.connection.readyState === 1) return true;

  if (!MONGODB_URI) {
    if (!hasLoggedFallback) {
      console.warn('MONGODB_URI is not configured. BioVault will use local demo storage.');
      hasLoggedFallback = true;
    }
    return false;
  }

  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('Connected to MongoDB successfully');
    return true;
  } catch (error) {
    console.error('Error connecting to MongoDB. Falling back to local demo storage:', error);
    return false;
  }
}

export function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

export default mongoose;
