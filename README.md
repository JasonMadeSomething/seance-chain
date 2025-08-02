# 🔮 Seance Chain

> **⚠️ STABILITY DISCLAIMER:** This project is currently in active development and is not yet considered stable. You may encounter bugs, incomplete features, or unexpected behavior. Use at your own risk in non-production environments only.

🧪 A blockchain-based application for conducting virtual seances and ouija board sessions. Connect with the spirit world through decentralized technology and preserve messages from beyond on the blockchain.

⚙️ Built using NextJS, RainbowKit, Hardhat, Wagmi, Viem, and Typescript.

*This project is built on top of Scaffold-ETH 2, an open-source toolkit for building decentralized applications (dapps) on the Ethereum blockchain.*

## 🌟 Features

- 👻 **Virtual Seances**: Create and participate in blockchain-powered seance sessions
- 🎮 **Ouija Board Interface**: Interact with a virtual ouija board to receive messages from the beyond
- 🔄 **Message Fragments**: Collect and combine message fragments from multiple participants
- 🖼️ **NFT Minting**: Preserve memorable seance sessions as NFTs on the blockchain
- 🔐 **Wallet Integration**: Connect with various wallet providers to participate in sessions

## ⚠️ Project Status

Seance Chain is currently in **ALPHA** development stage. The following limitations apply:

- Some features may be incomplete or behave unexpectedly
- Smart contracts have not undergone professional security audits
- The UI may contain bugs or usability issues
- Data persistence is not guaranteed between updates

We're actively working on improving stability and adding new features. Your feedback and bug reports are valuable to us!

## Requirements

Before you begin, you need to install the following tools:

- [Node (>= v20.18.3)](https://nodejs.org/en/download/)
- Yarn ([v1](https://classic.yarnpkg.com/en/docs/install/) or [v2+](https://yarnpkg.com/getting-started/install))
- [Git](https://git-scm.com/downloads)

## Quickstart

To get started with Seance Chain, follow the steps below:

1. Install dependencies:

```
cd seance-chain
yarn install
```

2. Run a local network in the first terminal:

```
yarn chain
```

This command starts a local Ethereum network using Hardhat. The network runs on your local machine and can be used for testing and development.

3. On a second terminal, deploy the Ouija Board contracts:

```
yarn deploy
```

This command deploys the Ouija Board smart contracts to the local network. The contracts are located in `packages/hardhat/contracts` and manage the seance sessions, message fragments, and NFT minting functionality.

4. On a third terminal, start the NextJS app:

```
yarn start
```

Visit the app on: `http://localhost:3000`. You can start a new seance session, join existing ones, or view past sessions that have been finalized.

## Project Structure

- **Smart Contracts**: Located in `packages/hardhat/contracts`
  - `OuijaContract.sol`: Main contract for managing seance sessions
  - `OuijaNFT.sol`: NFT contract for minting memorable sessions

- **Frontend**: Located in `packages/nextjs`
  - `/app/games/ouija`: Main ouija board interface
  - `/app/games/ouija/ritual/[ouijaId]`: Active seance session page
  - `/app/games/ouija/finalized/[ouijaId]`: Completed seance session page

## Testing

Run smart contract tests with:

```
yarn hardhat:test
```

## Contributing

We welcome contributions to Seance Chain! Please note the project's alpha status and expect frequent changes to the codebase.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.