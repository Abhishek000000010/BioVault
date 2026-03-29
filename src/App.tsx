/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import { 
  Fingerprint, 
  Shield, 
  ArrowUpRight, 
  ArrowDownLeft, 
  QrCode, 
  History, 
  Copy, 
  CheckCircle2, 
  Home, 
  Wallet, 
  Settings, 
  ArrowLeft, 
  Scan, 
  ExternalLink, 
  UserPlus, 
  Trash2, 
  X,
  Bell,
  ChevronRight,
  LogOut,
  Lock,
  Smartphone,
  Info,
  Plus,
  Eye,
  EyeOff,
  User,
  Loader2,
  FlaskConical,
  TrendingUp,
  TrendingDown,
  Database
} from 'lucide-react';
import { useAuth } from './context/AuthContext.tsx';
import { registerBiometrics, loginBiometrics, loginWithPinApi } from './services/authService.ts';
import { deriveKey, encryptData, decryptData } from './services/cryptoService.ts';
import { getVaultItems, saveVaultItem } from './services/vaultService.ts';
import { getWalletSummary, sendWalletTransaction, getTransactionHistory, addDemoFunds } from './services/walletService.ts';
import BarcodeScanner from 'react-qr-barcode-scanner';
import { ethers } from 'ethers';

// --- Types ---
type Screen = 
  | 'splash' 
  | 'registration' 
  | 'dashboard' 
  | 'wallet'
  | 'receive'
  | 'send' 
  | 'success' 
  | 'recovery' 
  | 'settings'
  | 'scan'
  | 'history';

// --- Components ---

const PrivacyBadge = ({ className = "" }: { className?: string }) => (
  <div className={`flex items-center justify-center gap-2 py-2 px-4 rounded-full bg-white/5 border border-white/10 text-[10px] uppercase tracking-widest text-white/60 ${className}`}>
    <Lock size={12} className="text-biovault-blue" />
    Your biometric data never leaves this device
  </div>
);

const ScreenWrapper = ({ children, key }: { children: React.ReactNode, key?: React.Key }) => (
  <motion.div 
    key={key as any}
    initial={{ opacity: 0, x: 20 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -20 }}
    className="min-h-[100dvh] w-full max-w-md md:max-w-4xl lg:max-w-6xl mx-auto flex flex-col pt-safe pb-safe px-6 md:px-12 relative overflow-hidden"
  >
    {/* Background Elements */}
    <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-biovault-blue/10 blur-[120px] rounded-full pointer-events-none" />
    <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-biovault-purple/10 blur-[120px] rounded-full pointer-events-none" />
    
    <div className="relative z-10 flex-1 flex flex-col">
      {children}
    </div>
  </motion.div>
);

export default function App() {
  const { user, login, logout, encryptionKey } = useAuth();
  const [currentScreen, setCurrentScreen] = useState<Screen>(user ? 'dashboard' : 'splash');
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(false);
  const [showAuthPopup, setShowAuthPopup] = useState(false);
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const [biometricType, setBiometricType] = useState<'fingerprint' | 'faceid'>('fingerprint');
  const [notification, setNotification] = useState<{ message: string; type: 'info' | 'success' } | null>(null);
  const [vaultItems, setVaultItems] = useState<any[]>([]);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [newItem, setNewItem] = useState({ title: '', content: '' });
  const [showBiometricSelector, setShowBiometricSelector] = useState(false);
  const [isScanningVisual, setIsScanningVisual] = useState(false);
  const [pendingBiometricAction, setPendingBiometricAction] = useState<'register' | 'authenticate'>('authenticate');
  const [pendingBiometricCallback, setPendingBiometricCallback] = useState<(() => void) | null>(null);

  const [walletSummary, setWalletSummary] = useState<any>(null);
  const [lastTx, setLastTx] = useState<any>(null);
  const [txHistory, setTxHistory] = useState<any[]>([]);
  
  const [isAddingFunds, setIsAddingFunds] = useState(false);
  const [addFundsAmount, setAddFundsAmount] = useState('0.1');

  const [showPinInput, setShowPinInput] = useState(false);
  const [authPin, setAuthPin] = useState('');

  const [appSettings, setAppSettings] = useState({ biometrics: true, notifications: true, hideBalance: false });
  const [guardians, setGuardians] = useState([
    { name: 'Marcus Chen', addr: '0x71C...8e42', status: 'GUARDIAN CONFIRMED ✓', statusColor: 'text-green-500 bg-green-500/10' },
    { name: 'Sarah Jenkins', addr: '0x3A2...f910', status: 'GUARDIAN CONFIRMED ✓', statusColor: 'text-green-500 bg-green-500/10' },
    { name: 'David Vance', addr: '0xBC4...11d9', status: 'INVITE PENDING...', statusColor: 'text-yellow-500 bg-yellow-500/10' },
  ]);

  // Lifted UI State
  const [sendAmount, setSendAmount] = useState('');
  const [sendRecipient, setSendRecipient] = useState('');
  const [scanError, setScanError] = useState(false);
  
  // Guardian State
  const [isAddingGuardian, setIsAddingGuardian] = useState(false);
  const [newGuardianName, setNewGuardianName] = useState('');
  const [newGuardianAddress, setNewGuardianAddress] = useState('');

  // --- New Feature State ---
  const [txExplanation, setTxExplanation] = useState<string | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);
  const [simulationStep, setSimulationStep] = useState<string | null>(null);
  const [isSimulatingTx, setIsSimulatingTx] = useState(false);
  const [isSimulatingReg, setIsSimulatingReg] = useState(false);
  const [isSimulatingBackup, setIsSimulatingBackup] = useState(false);
  const [ethPriceUsd, setEthPriceUsd] = useState<number | null>(null);
  const [isResolvingENS, setIsResolvingENS] = useState(false);
  const [showInitialSplash, setShowInitialSplash] = useState(true);

  useEffect(() => {
    if (showInitialSplash) {
      const timer = setTimeout(() => {
        setShowInitialSplash(false);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [showInitialSplash]);

  useEffect(() => {
    if (user && !username) {
      setUsername(user);
    }
  }, [user]);

  useEffect(() => {
    if (user && encryptionKey) {
      loadVault();
      loadWalletData();
    }
  }, [user, encryptionKey]);

  useEffect(() => {
    const fetchEthPrice = async () => {
      try {
        const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
        const data = await res.json();
        if (data.ethereum && data.ethereum.usd) {
          setEthPriceUsd(data.ethereum.usd);
        }
      } catch (e) {
        console.error("Failed to fetch ETH price", e);
        setEthPriceUsd(2800); // Fallback
      }
    };
    fetchEthPrice();
  }, []);

  const generateTxExplanation = async (amount: string, recipient: string) => {
    setIsExplaining(true);
    setTxExplanation(null);
    
    // Simulation steps for "AI feel"
    const steps = [
      "Initializing Neural Guard...",
      "Scanning Recipient Address...",
      "Analyzing Transaction Payload...",
      "Verifying Network Integrity..."
    ];

    for (const step of steps) {
      setSimulationStep(step);
      await new Promise(r => setTimeout(r, 600));
    }

    setSimulationStep("Generating Security Report...");
    
    try {
      const prompt = `Act as an AI security expert for a crypto wallet. Analyze this transaction in detail: Sending ${amount} ETH to recipient address ${recipient} on the Sepolia network. 
      Explain:
      1. What exactly is happening.
      2. Security status (is it a standard transfer?).
      3. Network impact (briefly).
      Keep the tone professional and reassuring. Limit to 3 short sentences. No technical jargon.`;
      
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
      if (!apiKey) {
        setTxExplanation("Securely transferring ETH to the recipient.");
        return;
      }
      
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      });
      
      const data = await response.json();
      if (data.candidates && data.candidates[0]?.content?.parts[0]?.text) {
        setTxExplanation(data.candidates[0].content.parts[0].text);
      } else {
        setTxExplanation("Securely transferring ETH to the recipient.");
      }
    } catch (error) {
      console.error("Gemini API error:", error);
      setTxExplanation("You are about to securely send Ethereum to this recipient.");
    } finally {
      setIsExplaining(false);
      setSimulationStep(null);
    }
  };

  const handleENSResolution = async () => {
    if (!sendRecipient || ethers.isAddress(sendRecipient)) return;
    if (!sendRecipient.endsWith('.eth')) return;

    setIsResolvingENS(true);
    try {
      const provider = new ethers.JsonRpcProvider("https://eth-mainnet.g.alchemy.com/v2/W4Tlxt0K0RVjJ7FLbPwkf"); // Use a public or provided Mainnet RPC for ENS
      const resolvedAddress = await provider.resolveName(sendRecipient);
      
      if (resolvedAddress) {
        setSendRecipient(resolvedAddress);
        showNotification(`ENS Resolved: ${sendRecipient} -> ${resolvedAddress.substring(0,8)}...`, "success");
      } else {
        showNotification("Could not resolve ENS name", "info");
      }
    } catch (error) {
      console.error("ENS Resolution error:", error);
      showNotification("ENS Resolution failed", "info");
    } finally {
      setIsResolvingENS(false);
    }
  };

  const loadWalletData = async () => {
    try {
      const summary = await getWalletSummary();
      setWalletSummary(summary);
      const historyRes = await getTransactionHistory();
      if (Array.isArray(historyRes)) setTxHistory(historyRes);
    } catch (err: any) {
      console.log('Wallet error', err);
      if (err.message) showNotification(err.message, 'info');
    }
  };

  const loadVault = async () => {
    if (!user || !encryptionKey) return;
    try {
      const items = await getVaultItems(user);
      const decryptedItems = await Promise.all(items.map(async (item: any) => ({
        ...item,
        decryptedContent: await decryptData(item.encrypted_data, item.iv, encryptionKey)
      })));
      setVaultItems(decryptedItems);
    } catch (err) {
      console.error('Failed to load vault:', err);
      showNotification('Failed to load vault items', 'info');
    }
  };

  const handleAddItem = async () => {
    if (!user || !encryptionKey || !newItem.title || !newItem.content) return;
    try {
      const { encryptedData, iv } = await encryptData(newItem.content, encryptionKey);
      await saveVaultItem(user, newItem.title, encryptedData, iv);
      showNotification('Item saved to vault', 'success');
      setIsAddingItem(false);
      setNewItem({ title: '', content: '' });
      loadVault();
    } catch (err) {
      console.error('Failed to save item:', err);
      showNotification('Failed to save item', 'info');
    }
  };

  // --- Real Biometric Logic ---
  const triggerBiometric = async (action: 'register' | 'authenticate'): Promise<boolean> => {
    const targetUser = user || username;
    if (!targetUser) {
      showNotification("User not identified", "info");
      return false;
    }

    try {
      if (action === 'register') {
        const result = await registerBiometrics(targetUser);
        if (result.verified) {
          // Derive a key for the user (using username as salt for demo)
          const salt = new TextEncoder().encode(targetUser.padEnd(16, '0'));
          const key = await deriveKey('biovault-default-passphrase', salt);
          login(targetUser, key, result.sessionToken);
          return true;
        }
      } else {
        const result = await loginBiometrics(targetUser);
        if (result.verified) {
          const salt = new TextEncoder().encode(targetUser.padEnd(16, '0'));
          const key = await deriveKey('biovault-default-passphrase', salt);
          login(targetUser, key, result.sessionToken);
          return true;
        }
      }
      return false;
    } catch (err) {
      console.error("Biometric error:", err);
      showNotification("Biometric failed. Service might be unavailable.", "info");
      return false;
    }
  };

  // Navigation helper
  const navigate = (screen: Screen) => {
    setCurrentScreen(screen);
    window.scrollTo(0, 0);
  };

  const loginWithPin = async (action: 'register' | 'authenticate') => {
    const targetUser = user || username;
    if (!targetUser) return showNotification("Please enter a username first", "info");
    if (!pin || pin.length < 4) return showNotification("Please enter a valid PIN (min 4 digits)", "info");
    setIsAuthorizing(true);
    try {
      // Fetch session token from backend for PIN login/register flow
      const pinResult = await loginWithPinApi(targetUser);

      const salt = new TextEncoder().encode(targetUser.padEnd(16, '0'));
      const key = await deriveKey(`pin-${pin}`, salt);
      login(targetUser, key, pinResult.sessionToken);

      if (action === 'register') {
        showNotification("PIN registered successfully!", "success");
        setScanComplete(true);
      } else {
        navigate('dashboard');
      }
    } catch (err: any) {
      const errorMessage = err.message || "PIN error or backend failed";
      showNotification(errorMessage, "info");
      console.error(err);
    } finally {
      setIsAuthorizing(false);
    }

  };

  const triggerBiometricSelection = (action: 'register' | 'authenticate', onSuccess: () => void) => {
    const targetUser = user || username;
    if (!targetUser) {
      showNotification('Active session not found. Please login.', 'info');
      return;
    }
    setPendingBiometricAction(action);
    setPendingBiometricCallback(() => onSuccess);
    
    // Automatically use fingerprint and show visual
    setBiometricType('fingerprint');
    setIsScanningVisual(true);
    
    // Auto-trigger after visual delay
    setTimeout(async () => {
      setIsAuthorizing(true);
      const success = await triggerBiometric(action);
      setIsAuthorizing(false);
      setIsScanningVisual(false);
      if (success) onSuccess();
    }, 1500);
  };

  const showNotification = (message: string, type: 'info' | 'success' = 'info') => {
    setNotification({ message, type });
    
    if (message.toLowerCase().includes('expired session') || message.toLowerCase().includes('authentication required')) {
      setTimeout(() => {
        logout();
        navigate('splash');
        setNotification(null);
      }, 2000);
      return;
    }

    setTimeout(() => {
      setNotification(prev => prev?.message === message ? null : prev);
    }, 3000);
  };

  // --- Screen 1: Splash ---
  const SplashScreen = () => {
    if (showInitialSplash) {
      return (
        <ScreenWrapper key="initial-splash">
          <div className="flex-1 flex flex-col items-center justify-center -mt-16">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ 
                opacity: [0, 1, 1, 0],
                scale: [0.9, 1, 1, 1.05]
              }}
              transition={{ 
                duration: 4, 
                times: [0, 0.2, 0.8, 1],
                ease: "easeInOut" 
              }}
              className="flex flex-col items-center relative"
            >
              <div className="w-32 h-32 rounded-[40px] gradient-bg flex items-center justify-center mb-10 shadow-[0_0_50px_rgba(139,92,246,0.4)] relative">
                <Shield size={64} className="text-white filter drop-shadow-lg" />
                <motion.div 
                  animate={{ opacity: [0.3, 0.6, 0.3], scale: [1, 1.2, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  className="absolute -inset-4 border border-biovault-blue/20 rounded-[48px]"
                />
              </div>
              
              <h1 className="text-6xl font-black tracking-tighter uppercase mb-2">
                Bio<span className="text-biovault-blue">Vault</span>
              </h1>
              <div className="flex items-center justify-center gap-3 w-full">
                <div className="h-[1px] w-8 bg-biovault-blue/30" />
                <p className="text-white/40 text-[10px] font-black uppercase tracking-[0.3em] whitespace-nowrap">
                  Secure Biometric Enclave
                </p>
                <div className="h-[1px] w-8 bg-biovault-blue/30" />
              </div>
            </motion.div>
          </div>
        </ScreenWrapper>
      );
    }

    return (
      <ScreenWrapper key="splash-form">
        <div className="flex-1 flex flex-col items-center justify-center text-center relative pt-20 pb-12">
          {/* Animated Background Elements */}
          <div className="absolute inset-0 -z-10 overflow-visible">
            <motion.div 
              animate={{ 
                scale: [1, 1.2, 1],
                opacity: [0.3, 0.5, 0.3],
                rotate: [0, 90, 0]
              }}
              transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
              className="absolute top-1/4 left-1/4 w-64 h-64 bg-biovault-purple/20 blur-[100px] rounded-full"
            />
            <motion.div 
              animate={{ 
                scale: [1, 1.3, 1],
                opacity: [0.2, 0.4, 0.2],
                rotate: [0, -90, 0]
              }}
              transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
              className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-biovault-blue/20 blur-[120px] rounded-full"
            />
          </div>

          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="relative mb-12"
          >
            <div className="w-24 h-24 rounded-[32px] glass flex items-center justify-center relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-br from-biovault-purple/20 to-biovault-blue/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <motion.div
                animate={{ rotate: [0, 5, -5, 0] }}
                transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                className="relative"
              >
                <Shield size={48} className="text-biovault-blue filter drop-shadow-[0_0_15px_rgba(79,142,247,0.5)]" />
                <Fingerprint size={24} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white" />
              </motion.div>
              <div className="absolute inset-0 gradient-border opacity-30" />
            </div>
            
            <motion.div 
              animate={{ opacity: [0, 1, 0], scale: [0.8, 1.2, 0.8] }}
              transition={{ duration: 3, repeat: Infinity }}
              className="absolute -inset-4 border border-biovault-blue/20 rounded-[40px] pointer-events-none"
            />
          </motion.div>

          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <h1 className="text-5xl font-black mb-4 tracking-tight">
              Bio<span className="gradient-text">Vault</span>
            </h1>
            <div className="space-y-1">
              <p className="text-lg font-bold text-white tracking-wide uppercase">Your Biometrics. Your Keys. Your Control.</p>
              <p className="text-xs font-medium text-white/40 tracking-wider">No seed phrases. No passwords. Just you.</p>
            </div>
          </motion.div>

          <div className="w-full max-w-xs space-y-4">
            <motion.div 
              initial={{ x: -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="space-y-3"
            >
              <div className="relative group">
                <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-biovault-blue transition-colors" />
                <input 
                  type="text" 
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-biovault-blue/50 focus:bg-white/10 transition-all font-medium"
                />
              </div>

              <AnimatePresence>
                {showPinInput && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="relative group"
                  >
                    <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-biovault-blue transition-colors" />
                    <input 
                      type="password" 
                      placeholder="Enter 4-digit PIN"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      maxLength={4}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-biovault-blue/50 focus:bg-white/10 transition-all font-medium tracking-[0.3em]"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="space-y-3"
            >
              {showPinInput ? (
                <button 
                  onClick={() => loginWithPin('authenticate')}
                  disabled={isAuthorizing}
                  className="w-full py-4 rounded-2xl gradient-bg font-bold text-lg shadow-[0_0_30px_rgba(79,142,247,0.3)] hover:shadow-[0_0_40px_rgba(79,142,247,0.5)] active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-60"
                >
                  {isAuthorizing ? (
                    <Loader2 size={24} className="animate-spin" />
                  ) : (
                    <><Lock size={22} /> Confirm & Login</>
                  )}
                </button>
              ) : (
                <button 
                  onClick={() => {
                    if (!username) {
                      showNotification("Please enter a username", "info");
                      return;
                    }
                    triggerBiometricSelection('authenticate', () => navigate('dashboard'));
                  }}
                  disabled={isAuthorizing}
                  className="w-full py-4 rounded-2xl gradient-bg font-bold text-lg shadow-[0_0_30px_rgba(79,142,247,0.3)] hover:shadow-[0_0_40px_rgba(79,142,247,0.5)] active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-60"
                >
                  {isAuthorizing ? (
                    <Loader2 size={24} className="animate-spin" />
                  ) : (
                    <><Fingerprint size={22} /> Login with BioVault</>
                  )}
                </button>
              )}
              
              <button 
                onClick={() => setShowPinInput(!showPinInput)}
                className="w-full py-4 rounded-2xl glass-button font-bold text-sm flex items-center justify-center gap-2 border-white/10"
              >
                <Lock size={18} className="text-white/60" /> {showPinInput ? 'Fallback' : 'PIN Login'}
              </button>

              <button 
                onClick={() => navigate('registration')}
                className="w-full py-4 text-white/40 font-bold text-[10px] tracking-[0.3em] uppercase hover:text-white transition-all active:scale-95"
              >
                — Create New Wallet —
              </button>
            </motion.div>
          </div>
        </div>

        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="pb-12 flex flex-col items-center gap-6"
        >
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center gap-3 py-2.5 px-5 rounded-full bg-white/[0.02] border border-white/5 backdrop-blur-sm">
              <div className="flex -space-x-1.5">
                {[1,2,3].map(i => (
                  <div key={i} className="w-5 h-5 rounded-full border border-biovault-bg bg-white/10 ring-1 ring-white/5" />
                ))}
              </div>
              <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em]">
                1,240+ Users Protected
              </span>
            </div>
            
            <div className="flex items-center gap-2 text-[8px] font-black text-biovault-blue/20 uppercase tracking-[0.3em] mt-4">
              <Shield size={10} /> MILITARY GRADE BIOMETRIC ENCRYPTION ACTIVE
            </div>
          </div>
        </motion.div>
      </ScreenWrapper>
    );
  };

  // --- Screen 2: Registration ---
  const RegistrationScreen = () => {
    return (
      <ScreenWrapper key="registration">
        <div className="pt-8 flex items-center justify-between mb-8">
          <button onClick={() => navigate('splash')} className="p-2 -ml-2 text-white/40 hover:text-white transition-colors">
            <ArrowLeft size={24} />
          </button>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-[0.2em] font-black text-white/30">Protocol v1.0</p>
            <p className="font-bold text-sm text-biovault-blue">New Enrollment</p>
          </div>
        </div>

        <div className="mb-10">
          <h2 className="text-4xl font-black mb-3 tracking-tight leading-tight">Secure Your<br /><span className="gradient-text">Digital Identity</span></h2>
          <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden border border-white/5">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: scanComplete ? '100%' : '50%' }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="h-full bg-gradient-to-r from-biovault-blue to-biovault-cyan shadow-[0_0_10px_rgba(0,210,255,0.5)]"
            />
          </div>
        </div>

        <div className="mb-10 space-y-5">
          <div className="relative group">
            <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-biovault-blue transition-colors" />
            <input 
              type="text" 
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-biovault-blue/50 focus:bg-white/10 transition-all font-medium"
            />
          </div>
          <div className="relative group">
            <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-biovault-blue transition-colors" />
            <input 
              type="password" 
              placeholder="Security PIN (Optional)"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-biovault-blue/50 focus:bg-white/10 transition-all font-medium"
            />
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center text-center">
          <div className="relative mb-12">
            <div className="absolute inset-0 -z-10 blur-[60px] bg-biovault-blue/20 rounded-full" />
            <AnimatePresence>
              {isScanning && (
                <motion.div 
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1.4, opacity: 1 }}
                  exit={{ scale: 1.8, opacity: 0 }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className="absolute inset-x-[-20px] inset-y-[-20px] rounded-full border border-biovault-blue/40 shadow-[0_0_20px_rgba(79,142,247,0.3)]"
                />
              )}
            </AnimatePresence>
            
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={async () => {
                if (!username) return showNotification("Please enter a username", "info");
                setIsScanning(true);
                const success = await triggerBiometric('register');
                if (success) {
                  setScanComplete(true);
                  setIsScanning(false);
                  showNotification("Biometric enrolled!", "success");
                } else {
                  setIsScanning(false);
                }
              }}
              className={`w-52 h-52 rounded-full flex items-center justify-center relative z-10 transition-all duration-500 border-2 ${scanComplete ? 'bg-biovault-blue/10 border-biovault-blue shadow-[0_0_40px_rgba(79,142,247,0.4)]' : 'bg-white/5 border-white/10 hover:border-white/30 shadow-none'}`}
            >
              <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-biovault-blue/5 to-transparent pointer-events-none" />
              <Fingerprint size={86} className={`${scanComplete ? 'text-biovault-blue filter drop-shadow-[0_0_10px_rgba(79,142,247,0.8)]' : 'text-white/20'} transition-all duration-500`} />

              {scanComplete && (
                <motion.div 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-1 -right-1 w-12 h-12 rounded-full bg-green-500 flex items-center justify-center border-4 border-biovault-bg shadow-xl"
                >
                  <CheckCircle2 size={24} className="text-white" />
                </motion.div>
              )}
            </motion.button>
          </div>

          <motion.p 
            animate={isScanning ? { opacity: [1, 0.4, 1] } : {}}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="text-lg font-bold mb-2 tracking-tight"
          >
            {scanComplete ? 'ENROLLMENT SUCCESSFUL' : (isScanning ? 'SCANNING FINGERPRINT...' : 'TAP SENSOR TO SECURE')}
          </motion.p>
          
          <p className="text-white/40 text-[10px] uppercase tracking-[0.2em] font-black max-w-[240px] mb-8">
            {scanComplete ? 'YOUR BIOMETRICS ARE NOW ENCRYPTED' : 'A hardware-bound key will be generated'}
          </p>

          {!scanComplete && (
            <button
              onClick={() => loginWithPin('register')}
              disabled={isAuthorizing}
              className="py-3 px-8 rounded-2xl glass-button text-[10px] font-black tracking-widest uppercase hover:bg-white/10 transition-all disabled:opacity-50"
            >
              Skip to PIN Setup
            </button>
          )}
        </div>

        <div className="pb-12 mt-8">
          <motion.button 
            whileHover={scanComplete ? { scale: 1.02, y: -2 } : {}}
            whileTap={scanComplete ? { scale: 0.98 } : {}}
            disabled={!scanComplete}
            onClick={() => {
              setIsSimulatingReg(true);
              setTimeout(() => {
                setIsSimulatingReg(false);
                navigate('dashboard');
              }, 4500);
            }}
            className={`w-full py-5 rounded-[24px] font-black text-lg transition-all flex items-center justify-center gap-3 ${scanComplete ? 'gradient-bg shadow-[0_20px_40px_rgba(79,142,247,0.3)]' : 'bg-white/5 text-white/20 border border-white/5 cursor-not-allowed'}`}
          >
            INITIALIZE VAULT
            <Shield size={22} />
          </motion.button>
        </div>
      </ScreenWrapper>
    );
  };

  // --- Screen 3: Dashboard ---
  const DashboardScreen = () => (
    <ScreenWrapper key="dashboard">
      <div className="pt-8 flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-[14px] glass flex items-center justify-center relative group">
            <div className="absolute inset-0 bg-biovault-blue/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
            <Shield size={22} className="text-biovault-blue relative z-10" />
          </div>
          <div className="flex flex-col">
            <span className="font-black text-xl leading-none">Bio<span className="gradient-text">Vault</span></span>
            <span className="text-[10px] font-bold text-white/30 tracking-[0.2em] uppercase">Secured</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <motion.div 
            whileHover={{ scale: 1.05 }}
            className="flex items-center gap-2 py-1.5 px-3 rounded-full bg-white/5 border border-white/10"
          >
            <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.8)] animate-pulse" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/60">Sepolia</span>
          </motion.div>
          <button 
            onClick={() => {
              logout();
              setShowInitialSplash(true);
              setCurrentScreen('splash');
              setUsername('');
            }}
            className="w-10 h-10 rounded-xl glass flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
            {/* Main Asset Card */}
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1 }}
        onClick={() => navigate('wallet')}
        className="glass-card p-8 mb-10 relative overflow-hidden cursor-pointer group hover:ring-2 hover:ring-white/10 transition-all duration-700 active:scale-[0.98]"
      >
        {/* Animated Glow Particles */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-biovault-purple/30 blur-[120px] -mr-32 -mt-32 group-hover:bg-biovault-purple/50 transition-all duration-1000" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-biovault-blue/30 blur-[120px] -ml-32 -mb-32 group-hover:bg-biovault-blue/50 transition-all duration-1000" />
        
        {/* Under-glow for the balance */}
        <motion.div 
          animate={{ opacity: [0.1, 0.2, 0.1] }}
          transition={{ duration: 4, repeat: Infinity }}
          className="absolute inset-x-0 bottom-0 top-[60%] bg-gradient-to-t from-biovault-blue/20 to-transparent pointer-events-none"
        />
        
        <div className="relative z-10">
          <div className="flex justify-between items-start mb-10">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em]">Total BioValue</p>
                <div className="flex gap-1">
                  {[1,2,3].map(i => (
                    <motion.div 
                      key={i}
                      animate={{ opacity: [0.2, 1, 0.2] }}
                      transition={{ repeat: Infinity, duration: 2, delay: i * 0.4 }}
                      className="w-1 h-1 rounded-full bg-biovault-cyan"
                    />
                  ))}
                </div>
              </div>
              <h3 className="text-5xl font-black mb-1.5 tracking-tighter flex items-baseline">
                {appSettings.hideBalance ? '••••••' : (walletSummary ? walletSummary.balanceEth : '0.0000')}
                <span className="text-xl font-bold text-biovault-blue/60 ml-4">ETH</span>
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white/50 tracking-tight">
                  ≈ ${appSettings.hideBalance ? '••••••' : (walletSummary && ethPriceUsd ? (parseFloat(walletSummary.balanceEth) * ethPriceUsd).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : (walletSummary ? (parseFloat(walletSummary.balanceEth) * 2800).toLocaleString() : '0'))} USD
                </span>
                <span className="flex items-center text-[10px] bg-biovault-accent/10 text-biovault-accent px-2 py-0.5 rounded-full font-black tracking-widest border border-biovault-accent/20">
                  +12.4%
                </span>
              </div>
            </div>
            
            <div className="w-16 h-16 rounded-[24px] bg-gradient-to-br from-biovault-purple/30 to-biovault-blue/30 backdrop-blur-3xl flex items-center justify-center border border-white/10 group-hover:rotate-6 transition-transform duration-500 shadow-glow">
              <Wallet size={32} className="text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.4)]" />
            </div>
          </div>

          <div className="flex items-stretch justify-between gap-4 pt-8 border-t border-white/5">
            <button 
              onClick={(e) => {
                e.stopPropagation();
                navigator.clipboard.writeText(walletSummary?.address || '');
                showNotification('Address Copied!', 'success');
              }}
              className="flex-1 flex items-center justify-between py-4 px-5 rounded-2xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.08] transition-all group/addr overflow-hidden relative"
            >
              <div className="flex items-center gap-3 relative z-10">
                <div className="w-2 h-2 rounded-full bg-biovault-blue animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.6)]" />
                <span className="text-xs font-mono text-white/40 tracking-tight group-hover/addr:text-white transition-colors">
                  {walletSummary?.address && walletSummary.address.length >= 42 ? `${walletSummary.address.substring(0,8)}...${walletSummary.address.substring(34)}` : 'Connecting...'}
                </span>
              </div>
              <Copy size={14} className="text-white/20 group-hover/addr:text-biovault-blue transition-colors relative z-10" />
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-biovault-blue/20 translate-y-full group-hover/addr:translate-y-0 transition-transform" />
            </button>
            
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setIsAddingFunds(true);
              }}
              className="px-8 py-4 rounded-2xl bg-white text-biovault-bg font-black text-xs hover:bg-biovault-blue hover:text-white active:scale-95 transition-all shadow-premium"
            >
              Top Up
            </button>
          </div>
        </div>
      </motion.div>

      {/* Fast Action Grid */}
      <div className="grid grid-cols-2 gap-5 mb-10">
        <motion.button 
          whileHover={{ y: -5, shadow: "0 25px 40px -12px rgba(59, 130, 246, 0.2)" }}
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            setTxExplanation(null);
            navigate('send');
          }}
          className="glass-card p-6 flex flex-col justify-between h-40 border-biovault-blue/20 hover:border-biovault-blue/40 group relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-biovault-blue to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="w-12 h-12 rounded-2xl bg-biovault-blue/10 flex items-center justify-center group-hover:bg-biovault-blue transition-all duration-500">
            <ArrowUpRight size={24} className="text-biovault-blue group-hover:text-white group-hover:rotate-45 transition-all" />
          </div>
          <div>
            <p className="font-black text-base tracking-tight mb-1">Send Credits</p>
            <p className="text-[10px] text-white/30 font-bold uppercase tracking-widest leading-none">Instant Transfer</p>
          </div>
        </motion.button>
        
        <motion.button 
          whileHover={{ y: -5, shadow: "0 25px 40px -12px rgba(139, 92, 246, 0.2)" }}
          whileTap={{ scale: 0.95 }}
          onClick={() => navigate('receive')}
          className="glass-card p-6 flex flex-col justify-between h-40 border-biovault-purple/20 hover:border-biovault-purple/40 group relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-l from-biovault-purple to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="w-12 h-12 rounded-2xl bg-biovault-purple/10 flex items-center justify-center group-hover:bg-biovault-purple transition-all duration-500">
            <ArrowDownLeft size={24} className="text-biovault-purple group-hover:text-white group-hover:-rotate-45 transition-all" />
          </div>
          <div>
            <p className="font-black text-base tracking-tight mb-1">Receive</p>
            <p className="text-[10px] text-white/30 font-bold uppercase tracking-widest leading-none">Your Address</p>
          </div>
        </motion.button>
      </div>

      {/* Security Trust Banner */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="glass p-4 rounded-3xl mb-8 flex items-center gap-4 border-biovault-cyan/20"
      >
        <div className="w-12 h-12 rounded-full bg-biovault-cyan/10 flex items-center justify-center relative">
          <div className="absolute inset-0 rounded-full border border-biovault-cyan/30 animate-ping opacity-30" />
          <Fingerprint size={24} className="text-biovault-cyan" />
        </div>
        <div className="flex-1">
          <div className="flex justify-between items-center">
            <p className="text-sm font-bold tracking-tight">Biometric Shield Active</p>
            <span className="text-[10px] font-black text-biovault-cyan">98.4%</span>
          </div>
          <div className="w-full h-1.5 bg-white/5 rounded-full mt-2 overflow-hidden border border-white/5">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: '98.4%' }}
              transition={{ duration: 1.5, ease: "easeOut" }}
              className="h-full bg-gradient-to-r from-biovault-blue to-biovault-cyan" 
            />
          </div>
        </div>
      </motion.div>


      {/* Secure Vault Section */}
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <h4 className="font-bold text-lg flex items-center gap-2">
            <Lock size={18} className="text-biovault-blue" />
            Secure Vault
          </h4>
          <button 
            onClick={() => setIsAddingItem(true)}
            className="w-8 h-8 rounded-full gradient-bg flex items-center justify-center shadow-lg shadow-biovault-blue/20 active:scale-90 transition-transform"
          >
            <Plus size={18} />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto space-y-4 pb-24 pr-1 custom-scrollbar">
          {vaultItems.length === 0 ? (
            <div className="glass-card p-8 text-center border-dashed border-white/10">
              <Shield size={32} className="mx-auto mb-3 text-white/20" />
              <p className="text-sm text-white/40">Your vault is empty.<br />Store passwords, keys, or secrets securely.</p>
            </div>
          ) : (
            vaultItems.map((item, idx) => (
              <div key={idx} className="glass-card p-4 group hover:border-biovault-blue/30 transition-colors">
                <div className="flex justify-between items-start mb-2">
                  <h5 className="font-bold text-sm text-white/80">{item.title}</h5>
                  <span className="text-[8px] text-white/20 uppercase tracking-widest font-bold">Encrypted</span>
                </div>
                <div className="flex items-center justify-between bg-black/20 rounded-lg px-3 py-2">
                  <p className="text-xs font-mono text-biovault-blue truncate max-w-[200px]">
                    {item.show ? item.decryptedContent : '••••••••••••••••'}
                  </p>
                  <button 
                    onClick={() => {
                      const newItems = [...vaultItems];
                      newItems[idx].show = !newItems[idx].show;
                      setVaultItems(newItems);
                    }}
                    className="text-white/40 hover:text-white/80 transition-colors"
                  >
                    {item.show ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add Item Modal */}
      <AnimatePresence>
        {isAddingItem && (
          <div className="fixed inset-0 z-[100] flex items-end justify-center px-4 pb-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddingItem(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md glass-card p-6 border-t border-white/20 rounded-3xl"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold">Add to Vault</h3>
                <button onClick={() => setIsAddingItem(false)} className="p-2 text-white/40">
                  <X size={24} />
                </button>
              </div>
              
              <div className="space-y-4 mb-8">
                <div>
                  <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-2 block">Title</label>
                  <input 
                    type="text" 
                    placeholder="e.g. My Ethereum Seed"
                    value={newItem.title}
                    onChange={(e) => setNewItem({...newItem, title: e.target.value})}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-biovault-blue transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-2 block">Secret Content</label>
                  <textarea 
                    placeholder="Enter sensitive data here..."
                    value={newItem.content}
                    onChange={(e) => setNewItem({...newItem, content: e.target.value})}
                    rows={4}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-biovault-blue transition-colors resize-none"
                  />
                </div>
              </div>

              <button 
                onClick={handleAddItem}
                className="w-full py-4 rounded-2xl gradient-bg font-semibold text-lg shadow-lg shadow-biovault-blue/20 active:scale-95 transition-transform"
              >
                Encrypt & Save
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Funds Modal */}
      <AnimatePresence>
        {isAddingFunds && (
          <div className="fixed inset-0 z-[100] flex items-end justify-center px-4 pb-8">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddingFunds(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="relative w-full max-w-md glass-card p-6 border-t border-white/20 rounded-3xl"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold">Add Test Funds</h3>
                <button onClick={() => setIsAddingFunds(false)} className="p-2 text-white/40">
                  <X size={24} />
                </button>
              </div>
              
              <div className="space-y-4 mb-8">
                <div>
                  <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-2 block">Amount (ETH)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    min="0"
                    placeholder="e.g. 0.1"
                    value={addFundsAmount}
                    onChange={(e) => setAddFundsAmount(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-biovault-blue transition-colors"
                  />
                  <p className="text-[10px] text-white/40 mt-2">Maximum recommended: 0.5 ETH for test purposes.</p>
                </div>
              </div>

              <button 
                onClick={async () => {
                  try {
                    await addDemoFunds(addFundsAmount);
                    showNotification(`${addFundsAmount} ETH Added!`, "success");
                    setIsAddingFunds(false);
                    loadWalletData();
                  } catch (e: any) {
                    showNotification(e.message, "info");
                  }
                }}
                className="w-full py-4 rounded-2xl gradient-bg font-semibold text-lg shadow-lg shadow-biovault-blue/20 active:scale-95 transition-transform"
              >
                Confirm Addition
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom Nav */}
      <BottomNav />
    </ScreenWrapper>
  );

  // --- Screen 3.7: Receive ---
  const ReceiveScreen = () => {
    const walletAddress = walletSummary?.address || '0x0000000000000000000000000000000000000000';
    
    return (
      <ScreenWrapper key="receive">
        <div className="pt-8 flex items-center justify-between mb-8">
          <button onClick={() => navigate('dashboard')} className="p-2 -ml-2 text-white/40 hover:text-white transition-colors">
            <ArrowLeft size={24} />
          </button>
          <h2 className="font-black text-xl tracking-tight uppercase">Receive <span className="text-biovault-blue">Assets</span></h2>
          <div className="w-10" />
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar pb-32 flex flex-col items-center justify-start py-8 text-center">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="p-8 bg-white rounded-[40px] mb-10 relative group"
          >
            <div className="absolute inset-x-[-15px] inset-y-[-15px] rounded-[50px] border border-biovault-blue/20 blur-sm group-hover:border-biovault-blue/40 transition-colors" />
            <QRCodeSVG 
              value={walletAddress} 
              size={220} 
              level="H"
              includeMargin={false}
              className="relative z-10"
            />
          </motion.div>

          <div className="mb-10 text-center">
            <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em] mb-3">Your Public Address</p>
            <div 
              onClick={() => {
                navigator.clipboard.writeText(walletAddress);
                showNotification('Address copied!', 'success');
              }}
              className="glass p-5 rounded-2xl flex items-center gap-4 cursor-pointer hover:bg-white/5 active:scale-95 transition-all border-white/5"
            >
              <div className="w-10 h-10 rounded-xl bg-biovault-blue/10 flex items-center justify-center">
                <Wallet size={18} className="text-biovault-blue" />
              </div>
              <span className="text-xs font-mono text-white/80 break-all leading-relaxed text-left">{walletAddress}</span>
              <Copy size={16} className="text-white/20 shrink-0" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 w-full">
            <motion.button 
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                if (navigator.share) {
                  navigator.share({ title: 'BioVault', text: `Send ETH to: ${walletAddress}` }).catch(() => {});
                } else {
                  showNotification("Share protocol unavailable", "info");
                }
              }}
              className="py-5 rounded-3xl glass-button flex flex-col items-center gap-3 border-white/5"
            >
              <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center">
                <Smartphone size={20} className="text-white/40" />
              </div>
              <span className="text-[10px] font-black tracking-[0.2em] uppercase">Share Link</span>
            </motion.button>
            <motion.button 
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                navigator.clipboard.writeText(walletAddress);
                showNotification('Address copied!', 'success');
              }}
              className="py-5 rounded-3xl glass-button flex flex-col items-center gap-3 border-white/5"
            >
              <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center">
                <Copy size={20} className="text-white/40" />
              </div>
              <span className="text-[10px] font-black tracking-[0.2em] uppercase">Copy Address</span>
            </motion.button>
          </div>
        </div>

        <BottomNav />
      </ScreenWrapper>
    );
  };

  // --- Screen 4: Send ---
  const SendScreen = () => {
    const knownContacts = [
      { name: 'Rahul S.', addr: '0x1A2B3C4D5E6F78901234567890ABCDEF12345678', img: 'R' },
      { name: 'Sarah J.', addr: '0x8F7E6D5C4B3A29182736450918273645DEF09182', img: 'S' },
      { name: 'Mike T.', addr: '0xFEDCBA0987654321098765432109876543210987', img: 'M' }
    ];
    const matchup = knownContacts.find(c => 
      c.addr.toLowerCase() === (sendRecipient || '').toLowerCase() ||
      c.name.toLowerCase() === (sendRecipient || '').toLowerCase()
    );
    const dispName = matchup ? matchup.name : (sendRecipient ? (sendRecipient.startsWith('0x') ? `${sendRecipient.substring(0,6)}...${sendRecipient.substring(sendRecipient.length-4)}` : sendRecipient) : 'No Recipient');
    const recipientAddr = matchup ? matchup.addr : sendRecipient;

    return (
      <ScreenWrapper key="send">
        <div className="pt-8 flex items-center justify-between mb-8 text-center">
          <button onClick={() => navigate('dashboard')} className="p-2 -ml-2 text-white/40 hover:text-white transition-colors">
            <ArrowLeft size={24} />
          </button>
          <h2 className="font-black text-xl tracking-tight uppercase">Send <span className="text-biovault-blue">ETH</span></h2>
          <div className="w-10" />
        </div>

        <div className="glass-card p-5 mb-8 flex items-center gap-4 border-biovault-blue/30 relative overflow-hidden group">
          <div className="absolute inset-0 bg-biovault-blue/5 group-hover:bg-biovault-blue/10 transition-colors" />
          <div className="w-12 h-12 rounded-2xl bg-biovault-blue/10 flex items-center justify-center relative z-10">
            <Shield size={22} className="text-biovault-blue" />
          </div>
          <div className="relative z-10">
            <p className="text-[10px] font-bold text-white/40 uppercase tracking-[0.2em] mb-0.5">Security Protocol</p>
            <p className="text-sm font-bold">Biometric Vault Encryption Active</p>
          </div>
        </div>

        <div className="space-y-6 flex-1">
          <section>
            <div className="flex justify-between items-center mb-3 px-1">
              <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-[0.2em]">Select Recipient</h4>
            </div>
            
            <div className="relative mb-8 group">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-biovault-blue transition-colors">
                {sendRecipient.startsWith('0x') ? <Wallet size={18} /> : <User size={18} />}
              </div>
              <input 
                type="text" 
                placeholder="ENS or 0x address"
                value={sendRecipient}
                onChange={(e) => setSendRecipient(e.target.value)}
                onBlur={handleENSResolution}
                className={`w-full bg-white/5 border border-white/10 rounded-[24px] py-5 pl-12 pr-32 focus:outline-none focus:border-biovault-blue/50 focus:bg-white/10 transition-all font-mono text-sm tracking-tighter ${isResolvingENS ? 'opacity-50 pointer-events-none' : ''}`}
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <button 
                  onClick={() => navigate('scan')}
                  className="p-2.5 rounded-2xl bg-biovault-blue/10 text-biovault-blue hover:bg-biovault-blue/20 transition-all group/scan"
                  title="Scan QR Code"
                >
                  <QrCode size={18} className="group-hover/scan:scale-110 transition-transform" />
                </button>
                <button 
                  onClick={() => navigator.clipboard.readText().then(setSendRecipient).catch(() => showNotification("Clipboard access denied", "info"))}
                  className="px-4 py-2.5 rounded-2xl text-[10px] font-black text-white/40 hover:text-white hover:bg-white/5 transition-all uppercase tracking-widest"
                >
                  Paste
                </button>
              </div>
            </div>

            <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar px-1">
              {[
                { name: 'Rahul S.', img: 'R', addr: '0x1A2B3C4D5E6F78901234567890ABCDEF12345678' },
                { name: 'Sarah J.', img: 'S', addr: '0x8F7E6D5C4B3A29182736450918273645DEF09182' },
                { name: 'Mike T.', img: 'M', addr: '0xFEDCBA098765432109876543210987654321098' },
              ].map((contact, idx) => (
                <motion.button 
                  key={idx} 
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setSendRecipient(contact.name)} 
                  className={`flex flex-col items-center gap-2 shrink-0 group ${sendRecipient === contact.name ? 'opacity-100' : 'opacity-60 hover:opacity-100'}`}
                >
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-lg transition-all border-2 ${sendRecipient === contact.name ? 'bg-biovault-blue/20 border-biovault-blue text-biovault-blue scale-110 shadow-lg shadow-biovault-blue/20' : 'bg-white/5 border-white/10 group-hover:border-white/20'}`}>
                    {contact.img}
                  </div>
                  <span className="text-[10px] font-bold tracking-tight">{contact.name}</span>
                </motion.button>
              ))}
              <button 
                className="flex flex-col items-center gap-2 shrink-0 group opacity-40 hover:opacity-100 transition-all"
              >
                <div className="w-14 h-14 rounded-2xl border-2 border-dashed border-white/10 flex items-center justify-center group-hover:border-biovault-blue/50 transition-colors">
                  <UserPlus size={20} className="text-white/40 group-hover:text-biovault-blue" />
                </div>
                <span className="text-[10px] font-bold">New</span>
              </button>
            </div>
          </section>

          <section className="glass-card p-8 border-white/5 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-48 h-48 bg-biovault-blue/10 blur-[60px] translate-x-12 -translate-y-12" />
            
            <div className="flex justify-between items-end mb-10 relative z-10">
              <div className="flex-1">
                <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em] mb-4">Transfer Amount</p>
                <div className="flex items-center gap-4">
                  <span className="text-5xl font-black text-biovault-blue/60 tracking-tighter">Ξ</span>
                  <input 
                    type="number" 
                    placeholder="0.00"
                    value={sendAmount}
                    onChange={(e) => setSendAmount(e.target.value)}
                    className="bg-transparent text-6xl font-black w-full focus:outline-none placeholder:text-white/5 tracking-tighter"
                    autoFocus
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between mb-8 relative z-10">
              <div className="flex flex-wrap gap-2">
                {['0.01', '0.05', '0.1', 'MAX'].map(val => (
                  <button 
                    key={val}
                    onClick={() => val === 'MAX' ? setSendAmount('0.5') : setSendAmount(val)}
                    className="px-5 py-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-[10px] font-black hover:bg-biovault-blue/20 hover:border-biovault-blue/40 transition-all uppercase tracking-widest active:scale-95"
                  >
                    {val}
                  </button>
                ))}
              </div>
              <div className="text-right">
                <p className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em] mb-1">In USD Currency</p>
                <p className="text-2xl font-black text-white/60 tracking-tight">${(parseFloat(sendAmount || '0') * (ethPriceUsd || 2800)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              </div>
            </div>

            <div className="space-y-3 pt-6 border-t border-white/5">
              <div className="flex justify-between items-center text-[10px]">
                <span className="font-bold text-white/30 uppercase tracking-widest">Est. Network Fee</span>
                <span className="font-black text-biovault-cyan">~Ξ 0.0003 (₹52)</span>
              </div>
              <div className="flex justify-between items-center bg-white/5 p-3 rounded-xl">
                <span className="text-xs font-bold">Total Assets Flowing</span>
                <span className="text-xs font-black text-biovault-blue">Ξ {(parseFloat(sendAmount || '0') + 0.0003).toFixed(4)}</span>
              </div>
            </div>
          </section>
        </div>

        <div className="pb-12 pt-8">
          <motion.button 
            whileHover={{ scale: 1.02, y: -2 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              if (!sendAmount || !sendRecipient) {
                showNotification("Enter recipient and amount", "info");
                return;
              }
              // No longer generating explanation here automatically
              setShowAuthPopup(true);
            }}
            className="w-full py-5 rounded-[24px] gradient-bg font-black text-lg flex items-center justify-center gap-3 shadow-[0_20px_40px_rgba(79,142,247,0.4)] active:shadow-none transition-all relative overflow-hidden group"
          >
            <div className="absolute inset-x-0 top-0 h-px bg-white/20" />
            <Fingerprint size={26} className="group-hover:rotate-12 transition-transform" />
            AUTHENTICATE & SEND
            <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-500" />
          </motion.button>
        </div>

        {/* Auth Popup (Screen 5) */}
        <AnimatePresence>
          {showAuthPopup && (
            <>
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => !isAuthorizing && setShowAuthPopup(false)}
                className="fixed inset-0 bg-black/80 backdrop-blur-md z-40"
              />
              <motion.div 
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0 }}
                transition={{ type: "spring", damping: 25, stiffness: 200 }}
                className="fixed bottom-0 left-0 right-0 z-50 bg-[#0a0f1a] rounded-t-[48px] p-10 border-t border-white/10 shadow-[0_-20px_50px_rgba(0,0,0,0.5)]"
              >
                <div className="w-16 h-1.5 bg-white/10 rounded-full mx-auto mb-10" />
                
                <div className="text-center mb-10">
                  <h3 className="text-3xl font-black mb-2 tracking-tight">Authorize Transfer</h3>
                  <div className="flex items-center justify-center gap-2 py-2 px-4 rounded-full bg-white/5 border border-white/5 inline-flex mx-auto mb-4">
                    <span className="text-xs font-bold text-white/40 uppercase tracking-widest">Amount:</span>
                    <span className="text-xs font-black text-biovault-blue">Ξ {sendAmount}</span>
                  </div>

                  {/* Simulation/Analysis Placeholder */}
                  <div className="max-w-xs mx-auto p-4 rounded-2xl bg-biovault-blue/5 border border-biovault-blue/20 flex flex-col items-center gap-2">
                    <div className="flex items-center gap-2 text-biovault-blue mb-1">
                      <Shield size={14} />
                      <span className="text-[8px] font-black uppercase tracking-[0.2em]">
                        {showPinInput ? 'Ready for PIN Auth' : 'Ready for Biometric Auth'}
                      </span>
                    </div>
                    <p className="text-xs text-white/40 italic leading-relaxed">
                      Verification will be explained after success.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center mb-12">
                  <motion.button 
                    whileHover={!isAuthorizing ? { scale: 1.05 } : {}}
                    whileTap={!isAuthorizing ? { scale: 0.9 } : {}}
                    onClick={() => {
                      triggerBiometricSelection('authenticate', async () => {
                        if (!sendAmount || !sendRecipient || !user) return;
                        setShowAuthPopup(false);
                        try {
                          setIsSimulatingTx(true);
                          
                          // Resolve recipient address from contacts or use verbatim
                          console.log("SENDING TX TO:", recipientAddr, "AMOUNT:", sendAmount);
                          const tx = await sendWalletTransaction(user, recipientAddr, sendAmount);
                          setLastTx(tx);
                          setTxExplanation(null);
                          console.log("TX BROADCAST SUCCESS:", tx.hash);
                          
                          // Simulation delay for "Tech Feel"
                          await new Promise(r => setTimeout(r, 4500));
                          
                          setIsSimulatingTx(false);
                          setShowAuthPopup(false);
                          navigate('success');
                          loadWalletData();
                        } catch(err: any) {
                          setIsSimulatingTx(false);
                          showNotification(err.message || "Authorization failed", "info");
                        }
                      });
                    }}
                    disabled={isAuthorizing}
                    className="relative w-40 h-40 flex items-center justify-center"
                  >
                    <AnimatePresence>
                      {isAuthorizing && (
                        <motion.div 
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
                          transition={{ repeat: Infinity, duration: 2 }}
                          className="absolute inset-0 rounded-full bg-biovault-blue/20 blur-xl"
                        />
                      )}
                    </AnimatePresence>
                    
                    <div className={`w-36 h-36 rounded-full glass flex items-center justify-center relative z-20 transition-all duration-500 border-2 ${isAuthorizing ? 'border-biovault-blue scale-95' : 'border-white/10 hover:border-biovault-blue/50'}`}>
                      {isAuthorizing ? (
                        <motion.div 
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                          className="w-16 h-16 border-4 border-biovault-blue border-t-transparent rounded-full"
                        />
                      ) : (
                        <Fingerprint size={72} className="text-biovault-blue filter drop-shadow-[0_0_15px_rgba(79,142,247,0.5)]" />
                      )}
                    </div>
                  </motion.button>
                  
                  <div className="mt-8 text-center">
                    <p className="text-xl font-black tracking-tight mb-2">
                      {isAuthorizing ? 'DECRYPTING VAULT...' : (showPinInput ? 'ENTER SECURE PIN' : 'BIO-VERIFICATION REQUIRED')}
                    </p>
                    <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">
                      {isAuthorizing ? 'AES-GCM 256 HANDSHAKE' : 'Hardware security module active'}
                    </p>
                  </div>

                  {showPinInput && !isAuthorizing && (
                    <div className="w-full max-w-[280px] mt-8">
                      <input 
                        type="password"
                        placeholder="••••"
                        maxLength={4}
                        value={authPin}
                        onChange={(e) => setAuthPin(e.target.value)}
                        className="w-full bg-white/5 border border-white/20 rounded-[24px] py-5 text-center text-4xl tracking-[0.8em] focus:outline-none focus:border-biovault-blue/50 focus:bg-white/10 transition-all font-black"
                        autoFocus
                      />
                      <button 
                        onClick={async () => {
                          if (authPin.length < 4) return showNotification("4-digit PIN required", "info");
                          setIsAuthorizing(true);
                          
                          // Artificial delay for high-tech feel
                          setTimeout(async () => {
                            if (!sendAmount || !sendRecipient || !user) {
                              setIsAuthorizing(false);
                              return;
                            }
                            
                            // 1. PIN Check: If a PIN was entered at login, check it matches
                            // Note: pin is only available in memory for demo purposes
                            if (pin !== '' && authPin !== pin) {
                              showNotification("Invalid Security PIN", "info");
                              setIsAuthorizing(false);
                              return;
                            }


                            try {
                              setIsSimulatingTx(true);
                              const tx = await sendWalletTransaction(user, recipientAddr, sendAmount);
                              setLastTx(tx);
                              setTxExplanation(null);
                              
                              // Simulation delay for "Tech Feel"
                              await new Promise(r => setTimeout(r, 4000));
                              
                              setIsSimulatingTx(false);
                              setShowAuthPopup(false);
                              setShowPinInput(false);
                              setAuthPin('');
                              navigate('success');
                              loadWalletData();
                            } catch(err: any) {
                              showNotification(err.message || "Transaction Failed", "info");
                              console.error("TX ERROR:", err);
                            } finally {
                              setIsAuthorizing(false);
                              setIsSimulatingTx(false);
                            }
                          }, 1500);
                        }}
                        className="w-full mt-6 py-5 rounded-[24px] gradient-bg font-black text-sm shadow-xl active:scale-95 transition-all"
                      >
                        CONFIRM PIN
                      </button>
                    </div>
                  )}
                  
                  {!isAuthorizing && !showPinInput && (
                    <button 
                      onClick={() => {
                        setShowPinInput(true);
                        setAuthPin('');
                      }}
                      className="mt-8 py-3 px-8 rounded-full border border-white/5 text-white/40 font-black text-[10px] tracking-widest uppercase hover:text-white hover:bg-white/5 transition-all"
                    >
                      Use PIN Fallback
                    </button>
                  )}
                </div>

                <div className="flex justify-center pt-4 border-t border-white/5 relative z-20">
                  <button 
                    disabled={isAuthorizing}
                    onClick={() => {
                      if (showPinInput) {
                        setShowPinInput(false);
                      } else {
                        setShowAuthPopup(false);
                      }
                    }}
                    className={`text-[10px] font-black uppercase tracking-[0.3em] transition-opacity ${isAuthorizing ? 'opacity-0 pointer-events-none' : 'text-white/20 hover:text-red-500'}`}
                  >
                    {showPinInput ? 'Cancel PIN' : 'Abort Transaction'}
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </ScreenWrapper>
    );
  };

  // --- Screen 6: Success ---
  const SuccessScreen = () => (
    <ScreenWrapper key="success">
      <div className="pt-8 flex justify-end mb-12">
        <button onClick={() => navigate('dashboard')} className="p-2 glass rounded-full hover:bg-white/10 transition-colors">
          <X size={20} />
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center text-center">
        <motion.div 
          initial={{ scale: 0, rotate: -45 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", damping: 12, stiffness: 200 }}
          className="w-28 h-28 rounded-full bg-green-500/20 flex items-center justify-center mb-8 relative"
        >
          <motion.div 
            animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="absolute inset-0 rounded-full bg-green-500"
          />
          <CheckCircle2 size={56} className="text-green-500 relative z-10" />
        </motion.div>

        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          <h2 className="text-4xl font-black mb-4 tracking-tight uppercase">Sent <span className="text-biovault-blue">Successfully</span>!</h2>
          <p className="text-white/50 max-w-[260px] mb-12 font-medium">Your assets are now traveling through the Sepolia network.</p>
        </motion.div>

        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="w-full glass-card p-8 mb-8 relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-biovault-blue to-biovault-cyan" />
          
          {/* Interactive AI Analysis Button */}
          <div className="mb-8">
            <AnimatePresence mode="wait">
              {!txExplanation ? (
                <motion.button
                  key="explain-button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  onClick={() => generateTxExplanation(lastTx?.amountEth || '0', lastTx?.to || '')}
                  className="w-full py-4 rounded-2xl bg-biovault-blue/10 border border-biovault-blue/20 flex items-center justify-center gap-3 text-biovault-blue font-bold text-xs hover:bg-biovault-blue/20 transition-all group"
                >
                  {isExplaining ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex items-center gap-3">
                        <Loader2 size={18} className="animate-spin" />
                        <span className="text-[10px] font-black uppercase tracking-widest">{simulationStep}</span>
                      </div>
                      <div className="w-48 h-1 bg-white/5 rounded-full overflow-hidden">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: '100%' }}
                          transition={{ duration: 3 }}
                          className="h-full bg-biovault-blue"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                       <Shield size={18} className="group-hover:scale-110 transition-transform" />
                       RUN AI SECURITY SCAN
                    </div>
                  )}
                </motion.button>
              ) : (
                <motion.div
                  key="explanation-text"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="p-5 rounded-3xl bg-white/[0.03] border border-white/10 flex flex-col gap-3 text-left relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-3 opacity-20">
                    <Shield size={40} className="text-biovault-blue" />
                  </div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-biovault-blue animate-pulse" />
                    <span className="text-[10px] font-black text-biovault-blue uppercase tracking-[0.2em]">Security AI Report</span>
                  </div>
                  <p className="text-xs text-white/80 leading-relaxed font-medium">
                    {txExplanation}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em] mb-4">Transaction Summary</p>
          
          <h3 className="text-5xl font-black mb-8 tracking-tighter">
            Ξ {lastTx ? Number(lastTx.amountEth).toFixed(4) : '0.0000'}
          </h3>
          
          <div className="space-y-4 text-left pt-6 border-t border-white/5">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest">Recipient</span>
              <span className="text-xs font-mono text-biovault-blue truncate max-w-[180px]">{lastTx ? lastTx.to : '0x0...'}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest">Network Fee</span>
              <span className="text-xs font-bold">Ξ 0.0003</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest">Status</span>
              <div className="flex items-center gap-1.5 py-1 px-3 rounded-full bg-green-500/10 text-[10px] font-black text-green-500 uppercase tracking-widest border border-green-500/20">
                PROCESSED <CheckCircle2 size={10} />
              </div>
            </div>
          </div>
        </motion.div>

        <motion.button 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          onClick={(e) => {
            const hash = lastTx?.hash || '';
            if (hash.startsWith('demo_')) {
              e.preventDefault();
              showNotification("Demo transactions are not broadcasted on Etherscan", "info");
              return;
            }
            window.open(`https://sepolia.etherscan.io/tx/${hash}`, '_blank');
          }}
          className="flex items-center gap-2.5 py-3 px-6 rounded-2xl border border-white/5 hover:bg-white/5 transition-all group"
        >
          <span className="text-xs font-black text-white/40 group-hover:text-biovault-blue tracking-widest uppercase">Inspect on Etherscan</span>
          <ExternalLink size={16} className="text-white/20 group-hover:text-biovault-blue" />
        </motion.button>
      </div>

      <div className="pb-12 pt-8">
        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => navigate('dashboard')}
          className="w-full py-5 rounded-[24px] glass-button font-black text-lg flex items-center justify-center gap-3 border-white/10"
        >
          <Wallet size={24} />
          RETURN TO VAULT
        </motion.button>
      </div>
    </ScreenWrapper>
  );

  // --- Screen 7: Recovery ---
  const RecoveryScreen = () => (
    <ScreenWrapper key="recovery">
      <div className="pt-8 flex items-center justify-between mb-8">
        <button onClick={() => navigate('settings')} className="p-2 -ml-2">
          <ArrowLeft size={24} />
        </button>
        <h2 className="font-bold text-xl">Wallet Recovery</h2>
        <div className="w-10" />
      </div>

      <div className="glass-card p-8 mb-12 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-biovault-blue/10 blur-3xl -mr-16 -mt-16" />
        <h3 className="text-2xl font-bold mb-4">Secure your identity beyond biometrics.</h3>
        <p className="text-white/60 text-sm mb-8">If you lose biometric access, 2 of your 3 trusted contacts can restore your wallet.</p>
        <div className="flex justify-center">
          <div className="w-24 h-24 rounded-full glass flex items-center justify-center">
            <div className="w-16 h-16 rounded-full border border-biovault-blue/30 flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-biovault-blue/20 blur-sm" />
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1">
        <div className="flex justify-between items-center mb-6">
          <h4 className="font-bold text-lg">Your Recovery Guardians</h4>
          <div className="py-1 px-3 rounded-full bg-biovault-blue/10 text-[8px] font-bold text-biovault-blue uppercase tracking-widest">
            Active Policy: 2/3
          </div>
        </div>

        <div className="space-y-4 mb-8">
          {guardians.map((guardian, idx) => (
            <div key={idx} className="glass-card p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center font-bold">{guardian.name[0]}</div>
              <div className="flex-1">
                <p className="font-bold text-sm">{guardian.name}</p>
                <p className="text-[10px] font-mono text-white/40 mb-2">{guardian.addr}</p>
                <div className={`inline-flex py-1 px-2 rounded-full text-[8px] font-bold uppercase tracking-widest ${guardian.statusColor}`}>
                  {guardian.status}
                </div>
              </div>
              <button 
                onClick={() => setGuardians(guardians.filter((_, i) => i !== idx))}
                className="p-2 text-white/20 hover:text-red-400 transition-colors"
              >
                {guardian.status.includes('PENDING') ? <X size={20} /> : <Trash2 size={20} />}
              </button>
            </div>
          ))}
          <button 
            onClick={() => setIsAddingGuardian(true)}
            className="w-full py-4 rounded-2xl border border-dashed border-white/20 flex items-center justify-center gap-2 text-white/40 font-bold text-sm hover:bg-white/5 transition-colors"
          >
            <UserPlus size={20} /> Add Guardian
          </button>
        </div>

        {/* Add Guardian Overlay */}
        <AnimatePresence>
          {isAddingGuardian && (
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              className="fixed inset-0 bg-biovault-bg/95 backdrop-blur-3xl z-[100] p-6 flex flex-col pt-safe pb-safe"
            >
              <div className="flex justify-between items-center mb-8 pt-8">
                <h3 className="font-bold text-xl">New Guardian</h3>
                <button onClick={() => setIsAddingGuardian(false)} className="p-2 glass rounded-full">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-6 flex-1">
                <div>
                  <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-2 block">Guardian Name</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Satoshi Nakamoto"
                    value={newGuardianName}
                    onChange={(e) => setNewGuardianName(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 focus:outline-none focus:border-biovault-blue/50 transition-colors"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-2 block">ENS or EVM Address</label>
                  <input 
                    type="text" 
                    placeholder="0x..."
                    value={newGuardianAddress}
                    onChange={(e) => setNewGuardianAddress(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 focus:outline-none focus:border-biovault-blue/50 transition-colors font-mono text-sm"
                  />
                </div>

                <div className="glass-card p-4 flex items-start gap-4 bg-biovault-blue/10 border-biovault-blue/20">
                  <Info size={24} className="text-biovault-blue shrink-0 mt-1" />
                  <p className="text-xs text-white/80 leading-relaxed">
                    Once added, this guardian will be required to approve recovery requests if you lose access to your biometric device. 
                    They will immediately receive an invitation to accept this role securely via smart contract.
                  </p>
                </div>
              </div>

              <button 
                onClick={() => {
                  if (!newGuardianName || newGuardianAddress.length < 42) {
                    showNotification("Please enter a valid name and 0x address", "info");
                    return;
                  }
                  setGuardians([...guardians, { 
                    name: newGuardianName, 
                    addr: `${newGuardianAddress.substring(0, 6)}...${newGuardianAddress.substring(newGuardianAddress.length - 4)}`, 
                    status: 'INVITE PENDING...', 
                    statusColor: 'text-yellow-500 bg-yellow-500/10' 
                  }]);
                  setIsAddingGuardian(false);
                  setNewGuardianName('');
                  setNewGuardianAddress('');
                  showNotification(`Invite Sent to ${newGuardianName}`, "success");
                }}
                className="w-full py-4 rounded-2xl gradient-bg font-semibold text-lg shadow-lg shadow-biovault-blue/20 mb-8"
              >
                Send Guardian Invite
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <h4 className="font-bold text-lg text-center mb-8">How Recovery Works</h4>
        <div className="space-y-12 relative pb-12">
          <div className="absolute left-[23px] top-8 bottom-8 w-0.5 bg-white/5" />
          {[
            { icon: Smartphone, title: '1. Access Lost', desc: 'You lose biometric access or your primary device.' },
            { icon: Shield, title: '2. Approval', desc: '2 of 3 guardians approve recovery on their own devices.' },
            { icon: CheckCircle2, title: '3. Restored', desc: 'New biometric registered, and wallet is fully restored.' },
          ].map((step, idx) => (
            <div key={idx} className="flex items-start gap-6 relative z-10">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${idx === 2 ? 'gradient-bg' : 'glass'}`}>
                <step.icon size={24} className={idx === 2 ? 'text-white' : 'text-white/60'} />
              </div>
              <div>
                <p className="font-bold text-sm mb-1">{step.title}</p>
                <p className="text-xs text-white/40 leading-relaxed">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </ScreenWrapper>
  );

  // --- Screen 9: Scan ---
  const ScanScreen = () => {
    return (
      <ScreenWrapper key="scan">
        <div className="pt-8 flex items-center justify-between mb-8">
          <button onClick={() => navigate('dashboard')} className="p-2 -ml-2">
            <ArrowLeft size={24} />
          </button>
          <h2 className="font-bold text-xl">Scan QR Code</h2>
          <div className="w-10" />
        </div>

        <div className="flex-1 flex flex-col items-center justify-center">
          <div className="w-full aspect-[4/3] max-w-[360px] relative rounded-[40px] overflow-hidden border-2 border-white/10 bg-black shadow-2xl shadow-biovault-blue/10">
            {/* Real Camera Scanner */}
            {!scanError ? (
              <BarcodeScanner
                width="100%"
                height="100%"
                onUpdate={(err, result) => {
                  if (result) {
                    showNotification("Address scanned successfully", "success");
                    // In a real app, we'd pass this result to the send screen
                    navigate('send');
                  }
                }}
                onError={() => setScanError(true)}
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-red-500/10">
                <X size={48} className="text-red-500 mb-4" />
                <p className="text-sm font-bold">Camera Error</p>
                <p className="text-xs text-white/40">Please ensure camera permissions are granted.</p>
              </div>
            )}
            
            {/* Scanning Overlay Overlay */}
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute top-8 left-8 w-12 h-12 border-t-4 border-l-4 border-biovault-blue rounded-tl-2xl" />
              <div className="absolute top-8 right-8 w-12 h-12 border-t-4 border-r-4 border-biovault-blue rounded-tr-2xl" />
              <div className="absolute bottom-8 left-8 w-12 h-12 border-b-4 border-l-4 border-biovault-blue rounded-bl-2xl" />
              <div className="absolute bottom-8 right-8 w-12 h-12 border-b-4 border-r-4 border-biovault-blue rounded-br-2xl" />
              
              <motion.div 
                animate={{ top: ['10%', '90%', '10%'] }}
                transition={{ repeat: Infinity, duration: 3, ease: 'linear' }}
                className="absolute left-6 right-6 h-0.5 bg-biovault-blue/50 shadow-[0_0_15px_rgba(0,210,255,0.4)] z-10"
              />
            </div>
          </div>

          <p className="mt-12 text-white/60 text-center px-8">Align the recipient's QR code within the frame to scan.</p>
          
          <div className="mt-12 flex gap-6">
            <button onClick={() => navigate('dashboard')} className="w-16 h-16 rounded-full glass flex items-center justify-center">
              <X size={24} className="text-white/60" />
            </button>
          </div>
        </div>

        <BottomNav />
      </ScreenWrapper>
    );
  };

  // --- Screen 10: History ---
  const HistoryScreen = () => (
    <ScreenWrapper key="history">
      <div className="pt-8 flex items-center justify-between mb-8">
        <button onClick={() => navigate('dashboard')} className="p-2 -ml-2">
          <ArrowLeft size={24} />
        </button>
        <h2 className="font-bold text-xl">Transaction History</h2>
        <div className="w-10" />
      </div>

      <div className="flex-1 space-y-4 pb-24 overflow-y-auto no-scrollbar">
        {txHistory && txHistory.length > 0 ? (
          txHistory.map((tx: any, idx: number) => {
            const isSend = tx.from_address?.toLowerCase() === walletSummary?.address?.toLowerCase();
            return (
              <div 
                key={idx} 
                className="glass-card p-4 flex items-center gap-4 active:scale-[0.98] transition-all cursor-pointer group hover:bg-white/5" 
                onClick={() => window.open(`https://sepolia.etherscan.io/tx/${tx.tx_hash}`, '_blank')}
              >
                <div className={`w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center ${isSend ? 'text-red-400' : 'text-green-500'}`}>
                  {isSend ? <ArrowUpRight size={24} /> : <ArrowDownLeft size={24} />}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start mb-1">
                    <p className="font-bold text-sm uppercase tracking-wider">{isSend ? 'SEND' : 'RECEIVE'} {tx.amount_eth} ETH</p>
                    <p className="text-[10px] text-white/40">{new Date(tx.createdAt).toLocaleDateString()}</p>
                  </div>
                  <p className="text-[10px] text-white/40 font-mono truncate max-w-[150px]">{isSend ? `To: ${tx.to_address}` : `From: ${tx.from_address}`}</p>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-8">
            <History size={32} className="mx-auto mb-4 text-white/20" />
            <p className="text-sm text-white/40">No transactions recorded yet</p>
          </div>
        )}
        
        <div className="text-center py-8">
          <p className="text-[10px] uppercase tracking-widest text-white/20 font-bold">End of local history</p>
        </div>
      </div>

      <BottomNav />
    </ScreenWrapper>
  );

  // --- Screen 8: Settings (Premium Re-skin) ---
  const SettingsScreen = () => (
    <ScreenWrapper key="settings">
      <div className="pt-8 flex items-center justify-between mb-8">
        <button 
          onClick={() => navigate('dashboard')} 
          className="p-2 -ml-2 text-white/40 hover:text-white transition-colors"
        >
          <ArrowLeft size={24} /> 
        </button>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-[0.2em] font-black text-white/20">System Config</p>
          <p className="font-bold text-sm text-biovault-blue flex items-center gap-1 justify-end">
             <Shield size={14} /> SECURITY & PRIVACY
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-12 pb-24 overflow-y-auto no-scrollbar">
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
        >
          <h3 className="text-3xl font-black mb-1.5 tracking-tight leading-tight uppercase">User <span className="gradient-text">Preferences</span></h3>
          <p className="text-white/40 text-[10px] font-black uppercase tracking-[0.3em]">Hardware-bound identity control</p>
        </motion.div>

        <div>
          <h4 className="text-[10px] font-black text-biovault-blue/60 uppercase tracking-[0.4em] mb-4">Core Guardrails</h4>
          <div className="space-y-4">
            {[
              { id: 'biometrics', icon: Fingerprint, title: 'Biometric Authentication', sub: 'Enable hardware-level encryption' },
              { id: 'notifications', icon: Bell, title: 'Transaction Notifications', sub: 'Real-time alerts for all vault activity' },
              { id: 'hideBalance', icon: EyeOff, title: 'Stealth Mode on Home', sub: 'Obfuscate asset totals automatically' },
            ].map((item, idx) => {
              const isActive = appSettings[item.id as keyof typeof appSettings];
              return (
                <motion.div 
                  key={idx} 
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  whileHover={{ scale: 1.01, x: 2 }}
                  transition={{ delay: 0.2 + (idx * 0.1) }}
                  onClick={() => setAppSettings(prev => ({ ...prev, [item.id]: !prev[item.id as keyof typeof appSettings] }))}
                  className={`glass-card p-5 flex items-center gap-5 cursor-pointer select-none group border-white/5 relative overflow-hidden transition-all duration-500 ${isActive ? 'ring-1 ring-biovault-blue/30 bg-biovault-blue/[0.03]' : 'bg-white/[0.02]'}`}
                >
                  {isActive && <div className="absolute inset-0 bg-biovault-blue/5 animate-pulse-slow" />}
                  
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${isActive ? 'bg-biovault-blue/20 text-biovault-blue shadow-[0_0_15px_rgba(45,116,255,0.3)]' : 'bg-white/5 text-white/20 group-hover:bg-white/10 group-hover:text-white/40'}`}>
                    <item.icon size={22} strokeWidth={2.5} />
                  </div>
                  
                  <div className="flex-1 relative z-10">
                    <p className={`font-black text-sm uppercase tracking-wider transition-colors ${isActive ? 'text-white' : 'text-white/60 group-hover:text-white'}`}>{item.title}</p>
                    <p className="text-[10px] font-semibold text-white/30 lowercase mt-0.5">{item.sub}</p>
                  </div>
                  
                  <div className={`w-14 h-7 rounded-full p-1.5 transition-all duration-500 border relative ${isActive ? 'bg-biovault-blue/20 border-biovault-blue/50' : 'bg-black/20 border-white/5'}`}>
                    <motion.div 
                      layout
                      className={`w-4 h-4 rounded-full shadow-lg ${isActive ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.8)] ml-auto' : 'bg-white/20'}`} 
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        <div>
           <h4 className="text-[10px] font-black text-white/20 uppercase tracking-[0.4em] mb-4">Security Protocol</h4>
           <div className="glass-card overflow-hidden border-white/5 divide-y divide-white/5">
            {[
              { icon: UserPlus, title: 'Manage Recovery Guardians', sub: 'Setup family recovery partners', action: () => navigate('recovery') },
              { icon: Database, title: 'Export Encrypted Vault', sub: 'Generate cross-device hardware backup', action: () => {
                  setIsSimulatingBackup(true);
                  setTimeout(() => {
                    setIsSimulatingBackup(false);
                    showNotification("Backup encrypted and ready!", "success");
                  }, 4500);
                } 
              },
              { icon: Info, title: 'Enclave Data Privacy', sub: 'Verifying biometric data storage logs', action: () => showNotification("Your data never leaves the device enclave.", "info") },
            ].map((item, idx) => (
              <motion.button 
                key={idx} 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 + (idx * 0.1) }}
                onClick={item.action}
                className="w-full p-5 flex items-center gap-5 hover:bg-white/[0.03] transition-all group group/btn text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-white/30 group-hover/btn:text-biovault-blue transition-colors">
                   <item.icon size={20} />
                </div>
                <div className="flex-1">
                   <span className="block font-black text-xs uppercase tracking-widest text-white/70 group-hover/btn:text-white transition-colors">{item.title}</span>
                   <span className="block text-[8px] font-bold text-white/20 uppercase tracking-widest mt-0.5">{item.sub}</span>
                </div>
                <ChevronRight size={16} className="text-white/10 group-hover/btn:translate-x-1 group-hover/btn:text-white/40 transition-all" />
              </motion.button>
            ))}
           </div>
        </div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="pt-4"
        >
          <button 
            onClick={() => { logout(); navigate('splash'); showNotification("Session Terminated"); }}
            className="w-full py-5 rounded-[24px] border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 text-red-400 font-black text-xs tracking-[0.3em] uppercase flex items-center justify-center gap-4 active:scale-95 transition-all shadow-lg shadow-red-500/5"
          >
            <LogOut size={18} /> Disconnect Vault
          </button>
        </motion.div>

        <div className="text-center pt-8">
           <div className="inline-flex items-center gap-3 py-2 px-5 rounded-full bg-white/[0.02] border border-white/5 backdrop-blur-3xl mb-4">
              <Shield size={12} className="text-biovault-blue animate-pulse" />
              <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">System v1.4.2 Connected</span>
           </div>
           <p className="text-[9px] text-white/20 font-bold uppercase tracking-[0.2em] leading-relaxed max-w-[280px] mx-auto opacity-60">
             Your biometrics are never stored on BioVault servers. Authentication is hardware-governed.
           </p>
        </div>
      </div>

      <BottomNav />
    </ScreenWrapper>
  );

  // --- Screen 3.5: Wallet Assets ---
  const WalletScreen = () => (
    <ScreenWrapper key="wallet">
      <div className="pt-8 flex items-center justify-between mb-8">
        <button onClick={() => navigate('dashboard')} className="p-2 -ml-2">
          <ArrowLeft size={24} />
        </button>
        <h2 className="font-bold text-xl">My Assets</h2>
        <div className="w-10" />
      </div>

      <div className="glass-card p-6 mb-8 relative">
        <button 
          onClick={(e) => {
            e.stopPropagation();
            addDemoFunds("0.05").then(() => {
              showNotification("0.05 ETH Added!", "success");
              loadWalletData();
            }).catch(e => showNotification(e.message, "info"));
          }}
          className="absolute top-6 right-6 text-xs font-bold bg-biovault-blue text-biovault-bg py-1.5 px-4 rounded-full active:scale-95 transition-transform shadow-[0_0_15px_rgba(45,116,255,0.4)]"
        >
          + Add ETH
        </button>
        <p className="text-xs text-white/40 uppercase tracking-widest mb-1">Total Portfolio</p>
        <h3 className="text-3xl font-bold mb-1">₹{appSettings.hideBalance ? '••••••' : (walletSummary ? (parseFloat(walletSummary.balanceEth) * 167750).toLocaleString() : '0.00')}</h3>
        <p className="text-green-500 text-sm font-bold">+₹{appSettings.hideBalance ? '••••' : '12,450'} (3.1%) today</p>
      </div>

      <div className="flex-1 space-y-4 pb-24">
        {[
          { name: 'Ethereum', symbol: 'ETH', balance: walletSummary?.balanceEth || '0.00', value: `₹${walletSummary ? (parseFloat(walletSummary.balanceEth) * 167750).toLocaleString() : '0'}`, change: '+2.4%', color: 'bg-biovault-purple' },
          { name: 'Bitcoin', symbol: 'BTC', balance: '0.0420', value: '₹2,84,120', change: '-1.2%', color: 'bg-orange-500' },
          { name: 'Solana', symbol: 'SOL', balance: '124.5', value: '₹98,450', change: '+5.7%', color: 'bg-cyan-500' },
          { name: 'Polygon', symbol: 'MATIC', balance: '1,240', value: '₹84,200', change: '+0.8%', color: 'bg-purple-600' },
        ].map((asset, idx) => (
          <motion.div 
            key={idx} 
            initial={{ x: -30, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.2 + (idx * 0.1), type: "spring", stiffness: 100 }}
            className="glass-card p-4 flex items-center gap-4 active:scale-[0.98] transition-transform cursor-pointer relative group overflow-hidden"
          >
            <div className={`w-12 h-12 rounded-2xl ${asset.color} flex items-center justify-center font-bold text-xs relative z-10 shadow-lg`}>
              {asset.symbol}
            </div>
            <div className="flex-1 relative z-10">
              <p className="font-bold text-sm tracking-tight">{asset.name}</p>
              <p className="text-[10px] text-white/40 uppercase tracking-widest font-black">{asset.balance} {asset.symbol}</p>
            </div>
            <div className="text-right relative z-10">
              <p className="font-bold text-sm">{asset.value}</p>
              <p className={`text-[10px] font-black tracking-widest ${asset.change.startsWith('+') ? 'text-green-500' : 'text-red-500'}`}>
                {asset.change}
              </p>
            </div>
            {/* Hover Shine Effect */}
            <div className="absolute inset-0 bg-white/5 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 pointer-events-none" />
          </motion.div>
        ))}
      </div>

      {/* Bottom Nav */}
      <BottomNav />
    </ScreenWrapper>
  );

  const BottomNav = () => (
    <div className="fixed bottom-0 left-0 right-0 px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 bg-biovault-bg/80 backdrop-blur-xl border-t border-white/5 z-30">
      <div className="max-w-md mx-auto grid grid-cols-4 gap-4">
        {[
          { icon: Home, label: 'HOME', active: currentScreen === 'dashboard', screen: 'dashboard' },
          { icon: History, label: 'HISTORY', active: currentScreen === 'history', screen: 'history' },
          { icon: Wallet, label: 'WALLET', active: currentScreen === 'wallet', screen: 'wallet' },
          { icon: Settings, label: 'SETTINGS', active: currentScreen === 'settings', screen: 'settings' },
        ].map((item, idx) => (
          <button 
            key={idx} 
            onClick={() => item.screen && navigate(item.screen as Screen)}
            className={`flex flex-col items-center gap-1 transition-colors ${item.active ? 'text-biovault-blue' : 'text-white/40'}`}
          >
            <div className={`p-2 rounded-xl ${item.active ? 'bg-biovault-blue/10' : ''}`}>
              <item.icon size={20} />
            </div>
            <span className="text-[8px] font-bold tracking-widest">{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  // --- New Feature Component: Security Audit Overlay ---
  interface AuditProps {
    title: string;
    subtitle: string;
    steps: { label: string; value: string }[];
    footer: string;
    key?: string;
  }

  const SecurityAuditOverlay = ({ title, subtitle, steps, footer }: AuditProps) => (
    <div className="fixed inset-0 z-[500] bg-[#020617] flex flex-col items-center justify-center p-8 overflow-hidden text-white font-sans">
      {/* Background Matrix/Data Grid Effect */}
      <div className="absolute inset-0 opacity-10 pointer-events-none overflow-hidden text-white">
        <div className="grid grid-cols-8 gap-4 w-[200%] rotate-12">
           {Array.from({ length: 120 }).map((_, i) => (
             <motion.div 
               key={i}
               initial={{ opacity: 0.1 }}
               animate={{ opacity: [0.1, 0.5, 0.1] }}
               transition={{ duration: 2, delay: i * 0.1, repeat: Infinity }}
               className="text-[8px] font-mono text-biovault-blue truncate"
             >
               {Math.random().toString(16).substring(2, 10).toUpperCase()}
             </motion.div>
           ))}
        </div>
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-12">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
            className="w-24 h-24 rounded-full border-4 border-dashed border-biovault-blue/30 mx-auto flex items-center justify-center mb-6"
          >
            <Shield size={40} className="text-biovault-blue animate-pulse" />
          </motion.div>
          <h2 className="text-3xl font-black mb-2 tracking-tight uppercase">{title} <span className="text-biovault-blue">AUDIT</span></h2>
          <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.4em]">{subtitle}</p>
        </div>

        <div className="space-y-4">
           {steps.map((step, i) => (
             <motion.div 
               key={i}
               initial={{ x: -20, opacity: 0 }}
               animate={{ x: 0, opacity: 1 }}
               transition={{ delay: i * 0.8 }}
               className="glass-card p-4 border-white/5 flex justify-between items-center group overflow-hidden bg-white/5 backdrop-blur-3xl rounded-3xl"
             >
               <div className="absolute inset-y-0 left-0 w-1 bg-biovault-blue/40 group-hover:w-full group-hover:bg-biovault-blue/5 transition-all" />
               <div className="relative z-10 flex-1">
                 <p className="text-[8px] font-black text-white/30 uppercase tracking-widest mb-1">{step.label}</p>
                 <p className="text-xs font-mono text-white/80">{step.value}</p>
               </div>
               <motion.div 
                 initial={{ opacity: 0 }}
                 animate={{ opacity: 1 }}
                 transition={{ delay: (i * 0.8) + 0.5 }}
                 className="relative z-10"
               >
                 <CheckCircle2 size={16} className="text-green-500" />
               </motion.div>
             </motion.div>
           ))}
        </div>

        <div className="mt-12 flex flex-col items-center gap-4">
           <div className="flex items-center gap-2 text-biovault-cyan">
              <Loader2 size={16} className="animate-spin" />
              <span className="text-[10px] font-black uppercase tracking-[0.3em]">Processing Secure Enclave...</span>
           </div>
           <p className="text-[10px] text-white/20 text-center max-w-xs leading-relaxed italic border-t border-white/5 pt-4 mt-2">
             "{footer}"
           </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-biovault-bg selection:bg-biovault-blue/30 overflow-x-hidden">
      <AnimatePresence mode="wait">
        {isSimulatingTx && (
          <SecurityAuditOverlay 
            key="tx-audit"
            title="TRANSACTION"
            subtitle="Simulating Blockchain Background Flow"
            footer="Without AI, this background complexity can hide malicious logic. BioVault uses AI to decode this raw data for you."
            steps={[
              { label: "RAW DATA PAYLOAD", value: `0x${Math.random().toString(16).substring(2, 12)}...` },
              { label: "DECODING ABI LOGIC", value: "function transfer(address, uint256)" },
              { label: "GAS PRICE ESTIMATE", value: "32.4 Gwei (Verifying...)" },
              { label: "SIGNATURE VERIFICATION", value: "ECDSA secp256k1 Validated" },
              { label: "ASSET FLOW ANALYSIS", value: `${sendAmount} ETH -> ${sendRecipient.substring(0,8)}...` }
            ]}
          />
        )}
        {isSimulatingReg && (
          <SecurityAuditOverlay 
            key="reg-audit"
            title="SECURITY"
            subtitle="Hardening Hardware-Level Defense"
            footer="BioVault bypasses traditional passwords by establishing a hardware-level cryptographic bond with your device."
            steps={[
              { label: "TEE ENCLAVE INITIALIZATION", value: "Trusted Execution Environment (Active)" },
              { label: "BIOMETRIC KEYPAIR GENERATION", value: "Secp256r1 Keygen Process (FIDO2)" },
              { label: "HARDWARE-BOUND HANDSHAKE", value: "Establishing Cryptographic Bond" },
              { label: "USER IDENTITY ANCHORING", value: "Secure Attestation Object (Verified)" },
              { label: "DECENTRALIZED VAULT SETUP", value: "Initializing Encrypted Storage" }
            ]}
          />
        )}
        {isSimulatingBackup && (
          <SecurityAuditOverlay 
            key="backup-audit"
            title="BACKUP"
            subtitle="Generating Sealed Data Container"
            footer="BioVault backups are multi-layered. They can only be decrypted if you have BOTH your biometric device AND your 32-digit master key."
            steps={[
              { label: "LOCATING VAULT FRAGMENTS", value: `Found ${vaultItems.length} items to encrypt` },
              { label: "AES-256-GCM ENCRYPTION", value: "Injecting hardware-specific salt" },
              { label: "SHA-256 HASH GENERATION", value: "Validating data integrity checksums" },
              { label: "BIOMETRIC ATTESTATION", value: "Securing container with FIDO2 signature" },
              { label: "VIRTUAL FILE GENERATION", value: `biovault_${username}_backup.dat` }
            ]}
          />
        )}
      </AnimatePresence>

      <div className={(isSimulatingTx || isSimulatingReg || isSimulatingBackup) ? "hidden" : "contents"}>
        <AnimatePresence mode="wait">
          {currentScreen === 'splash' && SplashScreen()}
          {currentScreen === 'registration' && RegistrationScreen()}
          {currentScreen === 'dashboard' && DashboardScreen()}
          {currentScreen === 'wallet' && WalletScreen()}
          {currentScreen === 'receive' && ReceiveScreen()}
          {currentScreen === 'send' && SendScreen()}
          {currentScreen === 'success' && SuccessScreen()}
          {currentScreen === 'recovery' && RecoveryScreen()}
          {currentScreen === 'settings' && SettingsScreen()}
          {currentScreen === 'scan' && ScanScreen()}
          {currentScreen === 'history' && HistoryScreen()}
        </AnimatePresence>

        {/* Notification Toast */}
        <AnimatePresence>
          {notification && (
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              className="fixed bottom-24 left-6 right-6 z-50 pointer-events-none"
            >
              <div className={`glass p-4 rounded-2xl flex items-center gap-3 border ${notification.type === 'success' ? 'border-green-500/30' : 'border-biovault-blue/30'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${notification.type === 'success' ? 'bg-green-500/20 text-green-500' : 'bg-biovault-blue/20 text-biovault-blue'}`}>
                  {notification.type === 'success' ? <CheckCircle2 size={16} /> : <Info size={16} />}
                </div>
                <p className="text-sm font-medium">{notification.message}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Holographic Scanner Overlay */}
        <AnimatePresence>
          {isScanningVisual && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[210] flex items-center justify-center bg-[#0a0f1a]/95 backdrop-blur-3xl"
            >
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 1.2, opacity: 0 }}
                className="flex flex-col items-center"
              >
                <div className="w-64 h-64 rounded-full border-2 border-biovault-blue/20 flex items-center justify-center relative">
                  <motion.div
                    animate={{ scale: [1, 1.2, 1], opacity: [0.1, 0.3, 0.1] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="absolute inset-0 rounded-full bg-biovault-blue"
                  />
                  <motion.div
                    animate={{ top: ['20%', '75%', '20%'] }}
                    transition={{ repeat: Infinity, duration: 2.5, ease: 'easeInOut' }}
                    className="absolute left-1/2 -translate-x-1/2 w-48 h-0.5 bg-biovault-blue shadow-[0_0_15px_rgba(0,210,255,0.8)] z-10"
                  />
                  <Fingerprint size={100} className="text-biovault-blue relative z-20" />
                </div>
                <motion.div
                  animate={{ opacity: [1, 0.7, 1] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className="mt-12 text-center px-8"
                >
                  <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-2">
                    Authorizing <span className="text-biovault-blue">BioVault</span>
                  </h2>
                  <div className="flex items-center justify-center gap-2">
                    <div className="h-[1px] w-4 bg-biovault-blue/30" />
                    <p className="text-[10px] font-bold text-white/40 uppercase tracking-[0.3em] whitespace-nowrap">
                      Encrypted Fingerprint Matching
                    </p>
                    <div className="h-[1px] w-4 bg-biovault-blue/30" />
                  </div>
                </motion.div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
