# EGovernance

Ethereum smart contract and minimal backend for an e-governance document flow.

## What This Repo Contains

- `contracts/EGovernance.sol`: the smart contract
- `backend/`: a small Express backend
- `flake.nix` and `foundry.toml`: local Solidity tooling with Nix + Foundry

## Contract Overview

The `EGovernance` contract manages:

- authorized wallet addresses
- records with on-chain generated `recordId` values
- record revocation
- authority checks

Each record stores:

- `id`
- `cid`
- `creationTimestamp`
- `issuer`
- `exists`
- `revoked`

Important behavior:

- only authorized wallets can create records
- record IDs are generated on-chain via `nextRecordId`
- the contract uses `block.timestamp` for record creation time
- the deployer becomes `administrator` and is automatically authorized
- record verification returns `true` only for existing records that have not been revoked
- authorized wallets are enumerable via `getAuthorizedPeople()`
- all record IDs are enumerable via `getAllRecordIds()`
- revoked record IDs are enumerable via `getRevokedRecordIds()`

## Local Solidity Workflow

Enter the Nix dev shell:

```bash
nix develop
```

Inside the dev shell, `CODEX_HOME` is set to [`.codex/`](/home/ale/Workspaces/Egovernance/.codex) in the current repository, so Codex session/state files stay local to this project instead of using `~/.codex`.

Build the contract:

```bash
forge build
```

Start a local chain:

```bash
anvil
```

Deploy to the local chain from another terminal:

```bash
nix develop
forge create contracts/EGovernance.sol:EGovernance \
  --rpc-url http://127.0.0.1:8545 \
  --private-key <ANVIL_PRIVATE_KEY>
```

Read the contract administrator:

```bash
cast call <DEPLOYED_ADDRESS> "administrator()(address)" \
  --rpc-url http://127.0.0.1:8545
```

Add an authorized person:

```bash
cast send <DEPLOYED_ADDRESS> "addAuthorizedPerson(address)" <WALLET_ADDRESS> \
  --rpc-url http://127.0.0.1:8545 \
  --private-key <ANVIL_PRIVATE_KEY>
```

Create a record:
The contract assigns the record ID automatically. You can read the next ID with:

```bash
cast call <DEPLOYED_ADDRESS> "nextRecordId()(uint256)" \
  --rpc-url http://127.0.0.1:8545
```

Then create a record with:

```bash
cast send <DEPLOYED_ADDRESS> "createRecord(string)" "<CID>" \
  --rpc-url http://127.0.0.1:8545 \
  --private-key <AUTHORIZED_PRIVATE_KEY>
```

Read a record:

```bash
cast call <DEPLOYED_ADDRESS> \
  "getRecord(uint256)((uint256,string,uint256,address,bool,bool))" 1 \
  --rpc-url http://127.0.0.1:8545
```

## Backend Overview

The backend has only two responsibilities:

1. verify a user's authority by checking the smart contract
2. upload a document to IPFS for an authorized user and return the CID

The backend does not store records in MongoDB and does not write CIDs on-chain.
After the backend returns a CID, the client or another signer must call the contract.

The frontend is completely client side. It authenticates with the backend, uploads documents
through the backend, and sends contract transactions directly from the user's wallet.
The frontend is a single app with two dashboard states:

- login screen for wallet connection
- administrator dashboard for authorized users
- public dashboard for non-authorized users

## Backend API

Routes:

- `GET /api/auth/nonce/:walletAddress`
- `POST /api/auth/login`
- `POST /api/upload`

### Auth Flow

1. Request a nonce from `GET /api/auth/nonce/:walletAddress`
2. Sign the message `Sign this nonce to login: <nonce>` with the wallet
3. Send `walletAddress` and `signature` to `POST /api/auth/login`
4. Use the returned JWT as `Authorization: Bearer <token>`

### Upload Flow

`POST /api/upload`:

- requires a valid JWT
- checks `isAuthorizedPerson(walletAddress)` on the contract
- uploads the file to IPFS through Pinata
- returns the CID

The uploaded file field name is `document`.

## Backend Setup

Install dependencies:

```bash
cd backend
npm install
```

Run the backend:

```bash
npm run dev
```

## Backend Environment

Create `backend/.env` with:

```env
CONTRACT_ADDRESS=0xYourDeployedContract
JWT_SECRET=replace_with_a_long_random_secret
PINATA_JWT=your_pinata_jwt
RPC_URL=http://127.0.0.1:8545
BACKEND_PORT=5000
FRONTEND_URL=http://localhost:3000
```

Notes:

- Pinata JWT is required for upload to work
- `FRONTEND_URL` should point to the frontend origin allowed by CORS

## Frontend Environment

Create `frontend/.env` with:

```env
VITE_BACKEND_URL=http://localhost:5000
VITE_CONTRACT_ADDRESS=0xYourDeployedContract
FRONTEND_PORT=3000
```

Notes:

- Backend and frontend env files are intentionally separate
- `FRONTEND_PORT` is used only by Vite through `frontend/vite.config.js`
- Vite-exposed frontend values must use the `VITE_` prefix
- this repo no longer relies on default values for environment variables

## Current Limitations

- nonces are stored in memory, so restarting the backend invalidates issued nonces
- the backend does not persist application state
- `verifyRecord(recordId)` returns `false` for revoked records
