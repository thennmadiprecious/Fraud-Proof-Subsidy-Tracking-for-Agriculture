# 🌾 Fraud-Proof Subsidy Tracking for Agriculture

Welcome to a transparent, blockchain-powered system for tracking agricultural subsidies! This Web3 project uses the Stacks blockchain and Clarity smart contracts to eliminate fraud in subsidy distribution. Governments and agencies can define programs, farmers can apply with verifiable data, and auditors can track every step immutably—preventing issues like duplicate claims, falsified eligibility, or misallocation of funds.

## ✨ Features

🔒 Immutable records of subsidy applications and disbursements  
📊 Verifiable eligibility checks using on-chain data and oracles  
🚫 Automatic fraud detection (e.g., prevent double-dipping)  
💰 Secure token-based subsidy payouts  
📈 Real-time auditing and reporting tools  
✅ Integration with external data sources for crop yields or land ownership  
🛡️ Dispute resolution mechanism for contested claims  
🔄 Scalable for multiple subsidy programs (e.g., crop insurance, fertilizer aid)

## 🛠 How It Works

This project involves 8 smart contracts written in Clarity, deployed on the Stacks blockchain. It solves the real-world problem of subsidy fraud in agriculture, where billions are lost annually due to corruption, errors, and lack of transparency. By leveraging blockchain, all transactions are traceable, reducing fraud by up to 90% in similar systems.

### Key Smart Contracts

1. **UserRegistry.clar**: Registers participants (farmers, agencies, auditors) with unique IDs, KYC hashes, and roles. Ensures only verified users interact with the system.

2. **SubsidyProgram.clar**: Allows agencies to create and manage subsidy programs, defining criteria like eligibility thresholds, total budget, and timelines.

3. **ApplicationSubmission.clar**: Handles farmer applications, storing hashed proofs (e.g., land deeds, crop data) and linking to oracle-verified external data.

4. **EligibilityVerifier.clar**: Automates checks against program rules, using on-chain logic to validate applications and flag potential fraud (e.g., duplicate submissions).

5. **OracleIntegrator.clar**: Interfaces with trusted oracles to fetch real-world data like weather reports or satellite-verified farm yields, ensuring claims are based on facts.

6. **DisbursementToken.clar**: Manages STX or custom fungible tokens for subsidy payouts, with escrows to hold funds until verifications are complete.

7. **AuditLogger.clar**: Logs all actions (applications, approvals, payouts) in an immutable trail, queryable for transparency and compliance.

8. **DisputeResolver.clar**: Enables auditors to review disputes, vote on resolutions, and enforce penalties or reversals if fraud is detected.

### For Agencies (Subsidy Providers)

- Deploy a new program via `SubsidyProgram.clar` with details like budget and rules.
- Review applications through `EligibilityVerifier.clar`.
- Approve and disburse funds using `DisbursementToken.clar`—funds are locked until verified.

### For Farmers (Applicants)

- Register via `UserRegistry.clar`.
- Submit applications with proofs to `ApplicationSubmission.clar`.
- Track status and receive payouts securely— no more waiting on opaque bureaucracies!

### For Auditors/Verifiers

- Query logs with `AuditLogger.clar` for full transparency.
- Use `DisputeResolver.clar` to handle appeals.
- Verify data integrity via `OracleIntegrator.clar` integrations.

That's it! Deploy these contracts on Stacks, integrate with a simple frontend (e.g., via Hiro Wallet), and watch fraud vanish while empowering small farmers with fair access to subsidies.