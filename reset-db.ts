import 'dotenv/config';
import { connectToDatabase } from './server/lib/mongodb.js';
import { UserModel, VaultItemModel } from './server/models/db.js';

async function reset() {
  await connectToDatabase();
  console.log('Clearing database to fix corrupted keys...');
  await UserModel.deleteMany({});
  await VaultItemModel.deleteMany({});
  console.log('Database cleared! Ready for a fresh start.');
  process.exit(0);
}

reset();
