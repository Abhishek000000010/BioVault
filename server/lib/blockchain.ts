import { ethers } from 'ethers';

let provider: ethers.JsonRpcProvider | null = null;
let wallet: any = null;

export function getBlockchain() {
  const infuraKey = process.env.INFURA_API_KEY;
  const privateKey = process.env.BACKEND_WALLET_PRIVATE_KEY;
  
  // SECURE FALLBACK: Check if Infura Key is missing or a placeholder
  const isPlaceholderKey = !infuraKey || infuraKey === 'your_infura_key' || infuraKey === 'demo';
  const hasValidRpc = process.env.SEPOLIA_RPC_URL && 
                     !process.env.SEPOLIA_RPC_URL.includes('your_infura_key') &&
                     !process.env.SEPOLIA_RPC_URL.includes('/demo');

  let rpcUrl = hasValidRpc 
    ? (process.env.SEPOLIA_RPC_URL as string)
    : (isPlaceholderKey 
        ? 'https://ethereum-sepolia-rpc.publicnode.com' // Reliable Public Sepolia RPC
        : `https://sepolia.infura.io/v3/${infuraKey}`);
  
  if (!provider) {
    if (isPlaceholderKey && !hasValidRpc) {
      console.warn('⚠️ No active Infura key detected. Using Public Sepolia RPC for read-only features.');
    }
    
    provider = new ethers.JsonRpcProvider(rpcUrl);
    try {
      if (privateKey && privateKey !== 'your_backend_signer_wallet_key' && privateKey.length >= 64) {
        wallet = new ethers.Wallet(privateKey, provider);
      } else {
        wallet = ethers.Wallet.createRandom(provider);
        console.warn('Using auto-generated demo wallet:', wallet.address);
      }
    } catch (e) {
      wallet = ethers.Wallet.createRandom(provider);
      console.warn('Failed to load wallet, generating demo wallet:', wallet.address);
    }
  }

  return { provider, wallet };
}
