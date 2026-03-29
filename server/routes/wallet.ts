import express from 'express';
import { ethers } from 'ethers';
import { getBlockchain } from '../lib/blockchain.js';
import { addDemoBalance, getDemoBalance, subtractDemoBalance } from '../lib/demoWallet.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { createTransaction, getTransactionsByUsername } from '../lib/store.js';

const router = express.Router();

function getWalletClient() {
  const blockchain = getBlockchain();

  if (!blockchain) {
    throw new Error('Blockchain wallet is not configured');
  }

  return blockchain;
}

function normalizeString(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

router.get('/summary', authMiddleware, async (req, res) => {
  try {
    const { provider, wallet } = getWalletClient();
    const username = req.auth!.username;
    const [balanceWei, network] = await Promise.all([
      provider.getBalance(wallet.address),
      provider.getNetwork(),
    ]);
    const realBalanceEth = ethers.formatEther(balanceWei);
    const demoBalanceEth = username ? await getDemoBalance(username) : '0';
    const balanceEth = (Number(realBalanceEth) + Number(demoBalanceEth)).toFixed(6);

    res.json({
      address: wallet.address,
      network: network.name || 'sepolia',
      chainId: Number(network.chainId),
      balanceEth,
      realBalanceEth,
      demoBalanceEth,
      isDemoMode: Number(demoBalanceEth) > 0,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch wallet summary' });
  }
});

router.post('/demo-credit', authMiddleware, async (req, res) => {
  try {
    const username = req.auth!.username;
    const amountInput = normalizeString(req.body.amountEth || '0.02');

    if (!username) {
      return res.status(401).json({ error: 'Username not found in session' });
    }

    const demoBalanceEth = await addDemoBalance(username, amountInput);
    res.json({
      username,
      demoBalanceEth,
      status: 'credited',
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Faucet failed' });
  }
});

router.get('/history', authMiddleware, async (req, res) => {
  try {
    const transactions = await getTransactionsByUsername(req.auth!.username);
    res.json(transactions);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to fetch transaction history' });
  }
});

router.post('/send', authMiddleware, async (req, res) => {
  try {
    const { provider, wallet } = getWalletClient();
    const toInput = normalizeString(req.body.to);
    const amountInput = normalizeString(req.body.amountEth);
    const requestedBy = req.auth!.username;

    if (!toInput || !amountInput) {
      return res.status(400).json({ error: 'Recipient and amount are required' });
    }

    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: 'Amount must be greater than zero' });
    }

    let resolvedAddress = toInput;
    if (!ethers.isAddress(toInput)) {
      const maybeAddress = await provider.resolveName(toInput);
      if (!maybeAddress) {
        return res.status(400).json({ error: 'Recipient address or ENS name is invalid' });
      }
      resolvedAddress = maybeAddress;
    }

    const amountWei = ethers.parseEther(amountInput);
    const balanceWei = await provider.getBalance(wallet.address);
    if (balanceWei < amountWei) {
      const demoBalanceEth = await getDemoBalance(requestedBy);
      if (Number(demoBalanceEth) < Number(amountInput)) {
        return res.status(400).json({ error: 'Insufficient wallet balance' });
      }

      await subtractDemoBalance(requestedBy, amountInput);
      const demoHash = `demo_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;

      const result = {
        hash: demoHash,
        from: wallet.address,
        to: resolvedAddress,
        amountEth: Number(amountInput).toFixed(6),
        status: 'demo-signed',
        mode: 'demo',
      } as const;

      await createTransaction({
        username: requestedBy,
        tx_hash: result.hash,
        from_address: result.from,
        to_address: result.to,
        amount_eth: result.amountEth,
        status: result.status,
        network: 'sepolia',
        mode: 'demo',
        gas_fee_eth: '0',
      });

      return res.json(result);
    }

    const tx = await wallet.sendTransaction({
      to: resolvedAddress,
      value: amountWei,
    });

    const receipt = await tx.wait();

    const result = {
      hash: tx.hash,
      from: wallet.address,
      to: resolvedAddress,
      amountEth: ethers.formatEther(amountWei),
      status: receipt?.status === 1 ? 'confirmed' : 'pending',
      blockNumber: receipt?.blockNumber ?? null,
      requestedBy: requestedBy || null,
      gasUsed: receipt?.gasUsed ? receipt.gasUsed.toString() : null,
      mode: 'onchain',
    } as const;

    await createTransaction({
      username: requestedBy,
      tx_hash: result.hash,
      from_address: result.from,
      to_address: result.to,
      amount_eth: result.amountEth,
      gas_fee_eth: result.gasUsed,
      status: result.status,
      network: 'sepolia',
      mode: result.mode,
    });

    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to send transaction' });
  }
});

export default router;
