# 3D Printing IP Protection - Secure CAD File Licensing

A Clarity smart contract for protecting intellectual property rights of 3D CAD files through blockchain-based licensing and print tracking on the Stacks blockchain.

## 🎯 Overview

This smart contract enables creators to monetize their 3D printable designs while maintaining control over their intellectual property. It provides a secure, transparent, and decentralized system for licensing CAD files with built-in print tracking and royalty management.

## ✨ Key Features

- **🔐 IP Protection**: Secure registration and licensing of CAD files with cryptographic hash verification
- **💰 Automated Royalties**: Built-in royalty system with customizable percentages (up to 50%)
- **📊 Print Tracking**: On-chain recording of every print for license compliance
- **⏰ Time-Limited Licenses**: Flexible licensing periods with block-based expiration
- **🔢 Print Quotas**: Configurable maximum prints per license
- **🔄 License Transfers**: Ability to transfer licenses between users
- **💵 Platform Fees**: Automated platform fee collection (configurable, max 20%)
- **🎚️ Creator Control**: File activation/deactivation capabilities
- **🔍 Transparency**: All transactions and prints recorded immutably on-chain

## 🏗️ Architecture

### Smart Contract Components

#### Data Structures

**CAD Files Map**
```clarity
{
  file-id: uint,
  creator: principal,
  file-hash: string-ascii,
  title: string-utf8,
  description: string-utf8,
  license-price: uint,
  max-prints: uint,
  royalty-percentage: uint,
  active: bool,
  total-licenses-sold: uint
}
```

**Licenses Map**
```clarity
{
  file-id: uint,
  licensee: principal,
  purchase-block: uint,
  expiry-block: uint,
  prints-remaining: uint,
  active: bool
}
```

**Print Records Map**
```clarity
{
  file-id: uint,
  licensee: principal,
  print-id: uint,
  print-block: uint,
  verified: bool
}
```

## 🚀 Getting Started

### Prerequisites

- [Clarinet](https://github.com/hirosystems/clarinet) v2.0.0 or higher
- [Node.js](https://nodejs.org/) v16 or higher (for testing)
- [Stacks Wallet](https://www.hiro.so/wallet) (for testnet/mainnet deployment)

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/cad-ip-protection.git
cd cad-ip-protection
```

2. **Install Clarinet**
```bash
# macOS/Linux
curl -L https://github.com/hirosystems/clarinet/releases/download/v2.0.0/clarinet-linux-x64.tar.gz | tar xz
sudo mv clarinet /usr/local/bin/

# Or using Homebrew (macOS)
brew install clarinet
```

3. **Initialize the project**
```bash
clarinet new cad-licensing-project
cd cad-licensing-project
```

4. **Add the contract**
```bash
# Copy the contract file to contracts/cad-ip-protection.clar
cp path/to/cad-ip-protection.clar contracts/
```

### Development

**Check contract syntax**
```bash
clarinet check
```

**Run tests**
```bash
clarinet test
```

**Start local console**
```bash
clarinet console
```

**Deploy to testnet**
```bash
clarinet deploy --testnet
```

## 📖 Usage Guide

### For Creators

#### 1. Register a CAD File

```clarity
(contract-call? .cad-ip-protection register-cad-file
  "abc123def456hash789"           ;; file-hash (SHA-256)
  u"3D Printer Gear"              ;; title
  u"High-precision mechanical gear for 3D printers"  ;; description
  u1000000                        ;; license-price (1 STX in microstacks)
  u10                             ;; max-prints
  u15                             ;; royalty-percentage (15%)
)
```

**Returns:** `(ok u1)` - The file ID

#### 2. Toggle File Status (Activate/Deactivate)

```clarity
(contract-call? .cad-ip-protection toggle-file-status u1)
```

### For Licensees

#### 1. Purchase a License

```clarity
(contract-call? .cad-ip-protection purchase-license
  u1      ;; file-id
  u144    ;; duration-blocks (~1 day on Stacks)
)
```

#### 2. Record a Print

```clarity
(contract-call? .cad-ip-protection record-print
  u1      ;; file-id
  u1      ;; print-id (unique for each print)
)
```

#### 3. Transfer License

```clarity
(contract-call? .cad-ip-protection transfer-license
  u1                              ;; file-id
  'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM  ;; new-licensee
)
```

### Query Functions

#### Check License Validity

```clarity
(contract-call? .cad-ip-protection check-license-valid
  u1                              ;; file-id
  'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM  ;; licensee
)
```

#### Get CAD File Details

```clarity
(contract-call? .cad-ip-protection get-cad-file u1)
```

#### Get License Details

```clarity
(contract-call? .cad-ip-protection get-license
  u1                              ;; file-id
  'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM  ;; licensee
)
```

#### Get Print Record

```clarity
(contract-call? .cad-ip-protection get-print-record
  u1                              ;; file-id
  'ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM  ;; licensee
  u1                              ;; print-id
)
```

## 💡 Use Cases

### 1. **Individual Designers**
Monetize your 3D designs while maintaining control over distribution and usage.

### 2. **Manufacturing Companies**
License CAD files for limited production runs with automated royalty payments.

### 3. **Educational Institutions**
Provide time-limited access to educational 3D models for students.

### 4. **Marketplaces**
Build a decentralized marketplace for 3D printable designs with built-in IP protection.

### 5. **Enterprise Solutions**
Track and manage CAD file usage across distributed manufacturing facilities.

## 🔒 Security Features

- **Decidable Code**: Clarity's decidability ensures predictable contract behavior
- **No Reentrancy**: Language design prevents reentrancy attacks
- **Access Control**: Built-in authorization checks for all sensitive operations
- **Immutable Records**: All prints and licenses permanently recorded on-chain
- **Validation Checks**: Comprehensive input validation and error handling

## 💰 Economic Model

### Platform Fee Structure

- **Default Fee**: 5% of license price
- **Configurable**: Contract owner can adjust (max 20%)
- **Distribution**: 
  - Platform: 5% held in contract
  - Creator: 95% (minus platform fee)

### Royalty System

- **Creator-Defined**: Set royalty percentage per file (0-50%)
- **Automated**: Royalties paid automatically with each license purchase
- **Transparent**: All payments recorded on-chain

## 📊 Cost Estimates

### Transaction Costs (Approximate)

| Operation | Estimated Cost (STX) |
|-----------|---------------------|
| Register CAD File | ~0.001 STX |
| Purchase License | 0.001 + License Price |
| Record Print | ~0.0005 STX |
| Transfer License | ~0.0008 STX |

*Note: Costs vary based on network congestion*

## 🧪 Testing

### Run All Tests
```bash
clarinet test
```

### Run with Coverage
```bash
clarinet test --coverage
```

### Test Coverage

- ✅ CAD File Registration
- ✅ License Purchase & Validation
- ✅ Print Recording & Tracking
- ✅ License Transfers
- ✅ File Status Management
- ✅ Platform Fee Management
- ✅ Edge Cases & Security
- ✅ Error Handling

**Total Tests**: 41 test cases covering all contract functions

## 📝 Error Codes

| Code | Constant | Description |
|------|----------|-------------|
| u100 | err-owner-only | Caller is not the contract/file owner |
| u101 | err-not-found | Requested resource not found |
| u102 | err-already-exists | Resource already exists |
| u103 | err-unauthorized | Unauthorized access attempt |
| u104 | err-insufficient-payment | Payment amount too low |
| u105 | err-license-expired | License has expired |
| u106 | err-max-prints-exceeded | Print quota exhausted |
| u107 | - | Royalty percentage exceeds 50% |
| u108 | - | Platform fee exceeds 20% |

## 🛣️ Roadmap

### Phase 1: Core Functionality ✅
- [x] CAD file registration
- [x] License management
- [x] Print tracking
- [x] Basic royalty system

### Phase 2: Enhanced Features (In Progress)
- [ ] NFT integration for licenses
- [ ] Bulk licensing options
- [ ] Subscription-based models
- [ ] Enhanced metadata storage (IPFS integration)

### Phase 3: Advanced Features (Planned)
- [ ] Multi-signature approvals for enterprise
- [ ] License marketplace integration
- [ ] Analytics dashboard
- [ ] API wrapper for external applications
- [ ] Mobile app integration

### Phase 4: Ecosystem (Future)
- [ ] Cross-chain bridge support
- [ ] DAO governance for platform decisions
- [ ] Creator verification system
- [ ] Dispute resolution mechanism

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Write tests for all new features
- Follow Clarity best practices
- Update documentation
- Run `clarinet check` before committing
- Ensure all tests pass

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Stacks Foundation](https://stacks.org/) for the Stacks blockchain
- [Hiro Systems](https://www.hiro.so/) for Clarinet and development tools
- The Clarity community for best practices and support

## 📞 Support

- **Documentation**: [docs.stacks.co](https://docs.stacks.co)
- **Discord**: [Stacks Discord](https://discord.gg/stacks)
- **Issues**: [GitHub Issues](https://github.com/yourusername/cad-ip-protection/issues)
- **Email**: support@yourproject.com

## 🔗 Useful Links

- [Clarity Language Documentation](https://docs.stacks.co/clarity)
- [Stacks Explorer](https://explorer.stacks.co/)
- [Clarinet Documentation](https://docs.hiro.so/clarinet)
- [Stacks.js SDK](https://github.com/hirosystems/stacks.js)

---

**Built with ❤️ on Stacks Blockchain**

*Securing 3D printing intellectual property, one block at a time.*