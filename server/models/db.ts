import mongoose from 'mongoose';

export interface IUser extends mongoose.Document {
  username: string;
  credential_id: string;
  public_key: string;
  counter: number;
  createdAt: Date;
}

export interface IVaultItem extends mongoose.Document {
  username: string;
  title: string;
  encrypted_data: string;
  iv: string;
  createdAt: Date;
}

const userSchema = new mongoose.Schema<IUser>({
  username: { type: String, required: true, unique: true },
  credential_id: { type: String, required: true },
  public_key: { type: String, required: true },
  counter: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now }
});

const vaultSchema = new mongoose.Schema<IVaultItem>({
  username: { type: String, required: true },
  title: { type: String, required: true },
  encrypted_data: { type: String, required: true },
  iv: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const UserModel = (mongoose.models.User as mongoose.Model<IUser>) || mongoose.model<IUser>('User', userSchema);
const VaultItemModel = (mongoose.models.VaultItem as mongoose.Model<IVaultItem>) || mongoose.model<IVaultItem>('VaultItem', vaultSchema);

export { UserModel, VaultItemModel };
