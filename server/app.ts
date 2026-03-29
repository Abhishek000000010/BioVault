import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import authRouter from './routes/auth.js';
import vaultRouter from './routes/vault.js';
import walletRouter from './routes/wallet.js';
import recoveryRouter from './routes/recovery.js';
import { getStorageMode } from './lib/store.js';

const app = express();

// Middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP for development with Vite
}));
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/vault', vaultRouter);
app.use('/api/wallet', walletRouter);
app.use('/api/recovery', recoveryRouter);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'BioVault API is running', storage: getStorageMode() });
});

export default app;
