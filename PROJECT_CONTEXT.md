# FT-02: BioVault - Biometric-Secured Decentralized Wallet System

## 📜 Problem Statement
Develop a decentralized digital wallet system that replaces traditional private key management with biometric authentication mechanisms, such as fingerprint recognition, for secure access and transaction authorization.

**The system should:**
*   Enable secure blockchain transactions using biometric verification.
*   Eliminate reliance on traditional private keys while maintaining decentralization.
*   Ensure privacy-preserving handling of biometric data.
*   Provide fallback mechanisms for secure access recovery.

---

## 🛠 Project Overview
**BioVault** is a next-generation crypto wallet and secure data vault. It leverages hardware-bound biometrics (WebAuthn) to replace vulnerable seed phrases and complex private keys. The application aims to make decentralized finance (DeFi) accessible to non-technical users without compromising security.

### 🏗 Technical Stack
*   **Frontend**: React 19, Vite, Tailwind CSS (Custom Premium Dark Theme), Lucide-React for iconography, Motion (formerly Framer Motion) for advanced animations.
*   **Backend**: Node.js, Express, TypeScript (running via `tsx`).
*   **Blockchain Engine**: Ethers.js v6 with high-performance provider fallbacks (Infura + Public RPCs).
*   **Protocol**: WebAuthn (FIDO2/Passkey) for biometric authentication and signing.
*   **Storage**: Hybrid Database Strategy (MongoDB for production, Local JSON file for demo/development).
*   **Security**: JWT for session management, AES-GCM for vault item encryption, HMAC for data integrity.

---

## 🚀 Core Features & Workflows

### 1. Biometric Registration & Login
*   **Workflow**: User enters a username and PIN -> Browser triggers `navigator.credentials.create` -> User touches fingerprint sensor -> Public key is sent to the server and stored.
*   **Security**: The private key never leaves the hardware's Secure Enclave.
*   **Key Derivation**: During login, the biometric signature is used to derive an application-specific encryption key for the Secure Vault.

### 2. Smart Wallet Management (Sepolia Testnet)
*   **Auto-Funding**: Integrated "Add Funds" modal allowing users to credit their demo balance with custom ETH amounts.
*   **Recipient Aliasing**: Users can select contacts (e.g., Rahul S., Sarah J.) by name. The system automatically resolves names to hex addresses.
*   **Transaction Flow**: 
    1. Input recipient and amount.
    2. Click "Authenticate & Send".
    3. Verify via Biometrics or a 4-digit PIN fallback.
    4. Transaction is broadcast to Sepolia with a live status tracker.

### 3. Secure Data Vault
*   **Encrypted Storage**: Users can store passwords, seed phrases (from other wallets), or secret notes.
*   **Privacy**: Data is encrypted client-side (or on the backend with derived keys) before storage. It is only viewable after successful biometric/PIN authentication.

### 4. Social Recovery (Multi-Guardian)
*   **Architecture**: Threshold-based recovery system.
*   **Mechanism**: A user adds "Guardians" (trusted addresses). If the biometric device is lost, the user can initiate recovery by having guardians approve the request through the recovery dashboard.

---

## 📁 System Architecture

### Frontend Components (`src/App.tsx`)
*   `SplashScreen`: Entry point with PIN/Biometric login.
*   `RegistrationScreen`: User onboarding and biometric enrollment.
*   `DashboardScreen`: Wallet balance, quick actions, and the Secure Vault.
*   `SendScreen`: Transaction interface with contact mapping and amount input.
*   `ReceiveScreen`: QR code display and address sharing.
*   `HistoryScreen`: Transaction trail with Etherscan links.

### Backend Infrastructure (`server/`)
*   `server/lib/blockchain.ts`: Manages Ethers.js providers and wallet instances. Includes robust fallback to public RPCs to prevent 401 Unauthorized errors.
*   `server/lib/store.ts`: Abstracted storage layer handling MongoDB vs. Local JSON.
*   `server/routes/auth.ts`: Handles WebAuthn challenge/response cycles and JWT issuance.
*   `server/routes/wallet.ts`: Manages balance checks, demo-credits, and transaction broadcasting.

---

## 🔐 Security Principles
1.  **Zero-Knowledge Biometrics**: No raw biometric data (fingerprints/face scans) is ever transmitted or stored on the server. The BioVault only handles cryptographic signatures.
2.  **State-of-the-Art UX**: Uses "glassmorphism" and curated color palettes (BioVault Blue #2D74FF, BioVault Purple #9D50BB) to provide a premium feel.
3.  **Resilience**: Implements automatic service recovery and fallback logic for RPC providers.

---

## ⚙️ Environment Configuration
The system requires a `.env` file with the following:
*   `INFURA_API_KEY`: For Ethereum network access (with public fallback logic).
*   `MONGODB_URI`: Primary database (optional; defaults to local JSON).
*   `ENCRYPTION_SECRET`: Master secret for additional data layering.
*   `JWT_SECRET`: For signing session tokens.
*   `BACKEND_WALLET_PRIVATE_KEY`: Primary key for signing transactions.

---

## 🚦 Future Roadmap
*   **AI Risk Assessment**: Integrating Gemini AI to scan transaction recipients for potential scam risks.
*   **Cross-Chain Support**: Expanding beyond Sepolia to Polygon and Arbitrum.
*   **Multi-Sig Integration**: Enabling enterprise-grade multi-signature biometric authorization.
