import mongoose from 'mongoose';
import 'dotenv/config';

async function testConnection() {
  const uri = process.env.MONGODB_URI;
  console.log('Attempting to connect to:', uri?.replace(/:([^@]+)@/, ':****@'));
  try {
    await mongoose.connect(uri as string);
    console.log('SUCCESS: Connected to MongoDB');
    process.exit(0);
  } catch (err) {
    console.error('ERROR:', err);
    process.exit(1);
  }
}

testConnection();
