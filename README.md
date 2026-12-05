<div align="center">
  <img src="docs/assets/awis-banner.jpg" alt="AWIS — Avalanche Cross-Chain Treasury Protocol" width="100%" />

  <br />
  <br />

  <h1>AWIS · Avalanche Cross-Chain Treasury Protocol</h1>

  <p>
    <strong>Reserve-protected, deterministic cross-chain stablecoin treasury yield routing built natively on Avalanche ICM (Teleporter) &amp; ICTT.</strong>
    <br />
    <em>Ödeme rezervini cüzdanda atomik olarak koruyan, 4 bacaklı köprü/gas maliyetini ve 300 saniyelik veri tazeliğini zincir üstünde doğrulayan Avalanche hazine yönlendirme protokolü.</em>
  </p>

  <p>
    <a href="https://awis-mvp.vercel.app/"><strong>Live App ↗</strong></a> ·
    <a href="https://awis-mvp.vercel.app/?usdt"><strong>Live C-Chain USDT Comparator ↗</strong></a> ·
    <a href="https://awis-mvp.vercel.app/?testnet"><strong>Fuji ↔ Dispatch Testnet ↗</strong></a> ·
    <a href="https://awis-mvp.vercel.app/?app"><strong>Local Sandbox ↗</strong></a> ·
    <a href="docs/assets/awis-presentation-tr.mp4"><strong>Presentation Video (TR) ↗</strong></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Avalanche-ICM%20%26%20ICTT-E84142?style=flat-square&logo=avalanche&logoColor=white" alt="Avalanche ICM & ICTT" />
    <img src="https://img.shields.io/badge/C--Chain%20Mainnet-Aave%20V3%20%C2%B7%20BENQI-E84142?style=flat-square" alt="C-Chain Mainnet Aave V3 and BENQI" />
    <img src="https://img.shields.io/badge/Solidity-0.8.30-111318?style=flat-square&logo=solidity&logoColor=white" alt="Solidity 0.8.30" />
    <img src="https://img.shields.io/badge/OpenZeppelin-5.4.0%20ERC--4626-111318?style=flat-square" alt="OpenZeppelin 5.4.0 ERC-4626" />
    <img src="https://img.shields.io/badge/Foundry-10%2F10%20Passing-166534?style=flat-square" alt="Foundry 10/10 Passing" />
    <img src="https://img.shields.io/badge/Node%20Tests-17%2F17%20Passing-166534?style=flat-square" alt="Node Tests 17/17 Passing" />
    <img src="https://img.shields.io/badge/CI-GitHub%20Actions-065f46?style=flat-square&logo=githubactions&logoColor=white" alt="GitHub Actions CI" />
    <img src="https://img.shields.io/badge/Deploy-Vercel%20Live-111318?style=flat-square&logo=vercel&logoColor=white" alt="Vercel Deployment" />
  </p>

  <p>
    <a href="#executive-summary--evaluation-matrix">Evaluation Matrix</a> ·
    <a href="#interface-preview">Interface Preview</a> ·
    <a href="#system-architecture">Architecture &amp; Diagrams</a> ·
    <a href="#deterministic-decision-engine">Decision Math</a> ·
    <a href="#smart-contract-security-invariants">Security Invariants</a> ·
    <a href="#verified-live-avalanche-on-chain-proofs">Live On-Chain Proofs</a> ·
    <a href="#quickstart--verification">Quickstart</a> ·
    <a href="#verifier-checklist">Verifier Checklist</a>
  </p>
</div>

---

## Executive Summary & Evaluation Matrix

**AWIS** solves a concrete institutional Web3 treasury problem: DAOs, protocols, and on-chain companies hold operational stablecoins on one chain (e.g., Avalanche C-Chain) to cover upcoming payroll and vendor payouts, leaving idle capital earning **0%**, while higher-yield ERC-4626 vaults exist on another Avalanche L1 (e.g., Dispatch). Moving funds manually across chains risks breaching payment reserves, losing money to hidden 4-leg bridge/gas fees, suffering bridge downtime past payment due dates, or granting unbounded custody to bots.

**AWIS addresses these failure modes with four coupled components:**
1. **Atomic On-Chain Reserve Enforcement (`AsyncRoute.sol` & `Treasury.sol`):** At funding time, if the treasury wallet's post-transfer balance falls even 1 base unit below the declared payment reserve, the entire transaction reverts atomically.
2. **Deterministic Conservative Decision Engine (`services/decision.ts` & `services/usdt-yield.ts`):** Pure `BigInt` valuation computing exact interest spread (rounded down), multi-leg FX-converted costs (`outbound`, `entry`, `exit`, `inbound`, plus optional `approval`/`withdrawal`, each rounded up), bridge transit downtime, break-even seconds, and a canonical `keccak256` quote ID. Missing or stale data (`> 300s`) strictly fails closed (`veri yetersiz`).
3. **Live Avalanche C-Chain Mainnet Yield Comparator (`/?usdt`):** Read-only real-time comparison of native USDT supply yields on **Aave V3** and **BENQI (`qiUSDTn`)** using live C-Chain (`43114`) reserve cash, supply caps, pause guards, AVAX gas price, Chainlink `AVAX/USD` & `USDT/USD` feeds, and 6 verified Snowtrace gas sample receipts.
4. **Policy-Bounded Cross-Chain Automation (`AsyncRoute.sol`, `services/operator.ts`, `services/testnet-operator.ts`):** After a first manual deposit is cryptographically acknowledged from the target L1 back to the source chain via **Avalanche ICM (Teleporter)**, the treasury owner can sign a versioned policy (`operator`, `limit`, `minNet`, `expiry`, `reserve`). Operators can never raise limits, redirect funds, replay quotes, bypass freshness/reserve checks, or call `withdraw()`.

| Evaluation Dimension | AWIS MVP Implementation & Verifiable Proof |
|---|---|
| **Live Deployment** | Deployed on Vercel at **[awis-mvp.vercel.app](https://awis-mvp.vercel.app/)** with 4 unified routes: `/` (Landing + Simulator), `/?usdt` (Live C-Chain Mainnet USDT Comparator), `/?testnet` (Fuji ↔ Dispatch ICM/ICTT Terminal), and `/?app` (Local Anvil 31337 Sandbox). |
| **Avalanche Native Stack** | Native **Avalanche ICM (Teleporter)** (`sendCrossChainMessage`, `receiveTeleporterMessage`) + **ICTT** (`sendAndCall`, 6-arg `receiveTokens`) live between **Fuji (`43113`)** and **Dispatch (`779672`)**, plus live **C-Chain Mainnet (`43114`)** Aave V3, BENQI & Chainlink reads. |
| **Smart Contracts** | Solidity `0.8.30`, OpenZeppelin `5.4.0`, ERC-4626 vault standard. [AsyncRoute.sol](contracts/src/AsyncRoute.sol) (6-stage cross-chain state machine + versioned operator policy) & [Treasury.sol](contracts/src/Treasury.sol) (single-chain ERC-4626 vault + guardian pause). |
| **Live On-Chain Verification** | **Completed real Fuji ↔ Dispatch & Aave V3 Fuji round-trips** (Dec 4–5, 2026): manual 3s ICTT round-trip, ICM pool confirmation, encrypted-keystore continuous operator allocation + policy revocation & withdrawal, Aave V3 Fuji supply/withdraw (`20.00` → `20.00 test USDC`, `0` outstanding), and 6 C-Chain Mainnet gas proofs. |
| **Deterministic Engine & Proxy** | Zero floating-point math (`BigInt` only). Canonical sorted-JSON `keccak256("awis-quote-v1:" + record)` quote IDs, conservative floor/ceil rounding, 300s freshness window, fail-closed `veri yetersiz`, and hardened read-only Dispatch RPC proxy ([api/dispatch-rpc.ts](api/dispatch-rpc.ts)). |
| **Automated Verification & CI** | GitHub Actions CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) + `npm test` verifying `tsc --noEmit`, Vite build, **17/17 Node tests** (6 test files), and **10/10 Foundry tests** (**27/27 total**). Playwright E2E verifies all 4 routes at `1440px`, `1280px`, and `390px` with zero horizontal overflow. |

---

## Interface Preview

AWIS pairs an Alpine obsidian and Avalanche crimson landing page with high-contrast treasury cockpits for both live Avalanche testnets (`?testnet`) and local two-chain simulation (`?app`).

### 1. Landing Page — Layered Alpine Parallax & Live Protocol Showcase (`/`)
<img src="docs/assets/preview-landing.png" alt="AWIS Landing Page — Alpine Horizon Parallax Hero" width="100%" />

### 2. Live Avalanche C-Chain Mainnet USDT Comparator (`/?usdt` · Aave V3 vs. BENQI)
<img src="docs/assets/preview-usdt.png" alt="AWIS Live C-Chain USDT Yield Comparator — Aave V3 vs BENQI" width="100%" />

### 3. Live Avalanche Testnet Treasury Terminal (`/?testnet` · Fuji `43113` ↔ Dispatch `779672`)
<img src="docs/assets/preview-testnet.png" alt="AWIS Testnet Cockpit — Fuji and Dispatch Live Treasury Dashboard" width="100%" />

### 4. Local EVM Two-Chain Sandbox (`/?app` · Anvil `31337`)
<img src="docs/assets/preview-sandbox.png" alt="AWIS Local EVM Sandbox — Anvil 31337 Launchpad" width="100%" />

---

## System Architecture

### End-to-End Cross-Chain Architecture

```mermaid
flowchart LR
    subgraph Client["Treasury Workspace (React 19 · viem v2)"]
        UI["Landing (/)\nTestnet (?testnet)\nLocal Sandbox (?app)"]
        DEC["services/decision.ts\nDeterministic BigInt Engine\n4-Leg Fees · 300s Freshness · Keccak-256 Quote"]
        OP["services/operator.ts\nPolicy-Bounded Stateless Operator\nEvent Replay Recovery"]
    end

    subgraph Fuji["Avalanche Fuji C-Chain (43113)"]
        TW["Treasury Wallet\n(Owner · Reserve Locked)"]
        HOME["AsyncRoute.sol\nSource Vault\n0x7410...a374"]
        ICTT_F["ICTT Token Home\n& Teleporter Messenger"]
    end

    subgraph Dispatch["Avalanche Dispatch L1 (779672)"]
        ICTT_D["ICTT Token Remote\n& Teleporter Messenger"]
        REMOTE["AsyncRoute.sol\nTarget Vault\n0x4ca4...55ce"]
        POOL["ERC-4626 Yield Pool\nTestnetPool.sol\n0x7410...a374"]
    end

    UI --> DEC
    OP --> DEC
    TW -- "1. approve() + startQuoted()\n(Atomic post-transfer reserve check)" --> HOME
    OP -- "automate(rev, quote, ...)\n(On-chain limit/freshness/minNet)" --> HOME
    HOME -- "2. sendAndCall() + ICM Command" --> ICTT_F
    ICTT_F == "Avalanche ICM / ICTT Relayer" ==> ICTT_D
    ICTT_D -- "3. receiveTokens() + receiveTeleporterMessage()" --> REMOTE
    REMOTE -- "4. invest(id) w/ minShares slippage guard" --> POOL
    REMOTE -. "5. confirmInvestment(id) via ICM\n(Unlocks confirmedPool on Fuji)" .-> ICTT_D
    POOL -- "6. returnFunds(id, minAssets) -> redeem()" --> REMOTE
    REMOTE -- "7. Bridge Return" --> ICTT_D
    ICTT_D == "Return Transfer" ==> ICTT_F
    ICTT_F -- "8. Decrement outstanding principal" --> HOME
    HOME -- "9. withdraw(id) (Owner-only)" --> TW
```

### 6-Stage `AsyncRoute.sol` Position State Machine

Every cross-chain position is uniquely identified by a deterministic `bytes32 id` and moves strictly forward through six auditable phases emitted via `event Transition(bytes32 indexed id, Phase phase, uint256 amount)`:

```mermaid
stateDiagram-v2
    [*] --> Available: Initial State
    Available --> Outbound: Fuji startQuoted() / automate()\nChecks reserve, quote, limit, expiry
    Outbound --> Delivered: Dispatch ICTT receiveTokens()\n+ ICM Command (Origin & Peer verified)
    Delivered --> Invested: Dispatch invest(id)\nERC-4626 deposit >= minShares
    Invested --> Invested: Dispatch confirmInvestment(id)\nSends ICM ack -> sets Fuji confirmedPool
    Delivered --> Returning: Dispatch returnFunds(id)\n(Direct recall if uninvested)
    Invested --> Returning: Dispatch returnFunds(id, minAssets)\nERC-4626 redeem >= minAssets
    Returning --> Returned: Fuji receiveTokens()\nDecrements open principal once
    Returned --> [*]: Fuji withdraw(id)\nOwner-only withdrawal -> Withdrawn event
```

### Policy-Bounded Operator Automation Sequence

```mermaid
sequenceDiagram
    actor Owner as Treasury Owner (Fuji)
    participant FujiVault as AsyncRoute (Fuji 43113)
    participant DispatchVault as AsyncRoute (Dispatch 779672)
    participant Operator as services/operator.ts

    Note over Owner,DispatchVault: Prerequisite: First manual round-trip proves target ERC-4626 pool
    DispatchVault->>FujiVault: ICM confirmInvestment(id) -> sets confirmedPool
    Owner->>FujiVault: setPolicy({operator, limit, minNet, expiry, reserve})
    FujiVault-->>FujiVault: revision++ & emit PolicyChanged(revision, ...)

    loop Evaluation Cycle
        Operator->>FujiVault: Read policy(), revision(), outstanding(), confirmedPool()
        Operator->>Operator: Run decide(scenario) with 4-leg fees & timestamp
        alt Missing data / stale (>300s) / net < minNet / limit exceeded
            Operator-->>Operator: Abort safely (0 txs sent, reason logged)
        else All invariants satisfied
            Operator->>FujiVault: automate(revision, quoteId, expiry, observed, amount, minShares, net)
            FujiVault->>FujiVault: Enforce msg.sender==operator, version==revision, !usedQuote, age<=300s, outstanding+amount<=limit, reserve
            FujiVault->>DispatchVault: ICTT sendAndCall() + ICM Command
            FujiVault-->>Owner: emit Automated(id, quoteId, revision, reportedNet)
        end
    end

    Owner->>FujiVault: revokePolicy() (Anytime instant kill-switch)
    Note over Owner,FujiVault: In-flight positions remain tracked & owner can always returnFunds() + withdraw()
```

---

## Deterministic Decision Engine

Implemented in [`services/decision.ts`](services/decision.ts) with zero floating-point arithmetic (`BigInt` throughout):

- **Time & Horizon Accounting:**
  - `horizon = due - now` (exact Unix seconds)
  - `downtime = outboundSeconds + inboundSeconds + idleSeconds`
  - `earning = max(0, horizon - downtime)`
  - Source capital earns across full `horizon`; target capital earns only across `earning` (deducting bridge & idle latency).
- **Conservative Rounding (Never Overstates Yield):**
  - Interest spread (`delta = targetInterest - sourceInterest`) over a 365-day scale (`365 * 86400 * 10000`) is rounded **down** toward negative.
  - Each of the 4 cost legs (`outbound`, `entry`, `exit`, `inbound`) is converted from its native fee asset into stablecoin base units via exact rational FX `(numerator / denominator)` and rounded **up** (`ceil(units * numerator / denominator)`).
  - `net = floor(delta / scale) - sum(ceil(legCosts))`
- **Break-Even Calculation:**
  - Computes the exact earliest whole second (`breakEvenSeconds`) where incremental target yield covers all 4 fee legs plus source opportunity cost during transit (`null` if spread `<= 0`).
- **Canonical Quote Fingerprinting:**
  - Every field of `Scenario` is recursively key-sorted and serialized into canonical JSON, then hashed via `keccak256(stringToHex("awis-quote-v1:" + record))`. Any change to rate, fee, timestamp, or slippage alters the quote ID.
- **Fail-Closed Safety (`evaluateObservedRoute`):**
  - On public testnets where real market APR, verified round-trip latency, or FX fee feeds are absent, the engine refuses to fabricate assumptions and deterministically returns **`veri yetersiz`** (`decision: "veri yetersiz"`).
- **Live Avalanche C-Chain Mainnet USDT Net-Yield Engine (`services/usdt-yield.ts` & `services/usdt-gas.ts`):**
  - Reads live block-pinned `43114` C-Chain state for **Aave V3** (`getReserveData`, `getReserveCaps`, `getATokenTotalSupply`, `getVirtualUnderlyingBalance`) and **BENQI `qiUSDTn`** (`supplyRatePerTimestamp`, `getCash`, `mintGuardianPaused`, `markets`).
  - Automatically computes 3-step (`İzin`, `Yatırma`, `Çekim`) gas cost in USDT base units using verified mainnet Snowtrace gas receipts (`services/usdt-gas-samples.ts`), live C-Chain gas price, and Chainlink `AVAX/USD` & `USDT/USD` oracles, rounding **up** via exact `BigInt` math. Pools with stale data (`> 300s`), paused supply, insufficient cash, or exceeded caps are deterministically excluded.

---

## Smart Contract & Infrastructure Security Invariants

| Security Risk / Attack Vector | Enforcement Mechanism | Source & Function |
|---|---|---|
| **Payment Reserve Breach** | Post-transfer `token.balanceOf(owner) >= reserve` checked inside `_start()`; reverts atomically if breached. | [AsyncRoute.sol](contracts/src/AsyncRoute.sol) `_start()`, [Treasury.sol](contracts/src/Treasury.sol) |
| **Quote Replay Attack** | `mapping(bytes32 => bool) public usedQuote` permanently marks every consumed quote ID. | [AsyncRoute.sol](contracts/src/AsyncRoute.sol) `startQuoted()`, `automate()` |
| **Stale Market / Rate Data** | Enforces `observed <= block.timestamp` and `block.timestamp - observed <= 300` seconds on-chain and in `usdt-yield.ts`. | [AsyncRoute.sol](contracts/src/AsyncRoute.sol) `automate()`, [usdt-yield.ts](services/usdt-yield.ts) |
| **Principal Limit Bypass** | Tracks active `outstanding` principal across both manual and automated positions; `outstanding + amount <= policy.limit`. Profit/loss does not inflate limit; verified return decrements original principal exactly once. | [AsyncRoute.sol](contracts/src/AsyncRoute.sol) `outstanding`, `principal[id]` |
| **Unverified Target Pool** | `setPolicy()` reverts unless `confirmedPool != address(0)`, which can only be set by an authenticated ICM `confirmInvestment()` callback from the bound peer after a real manual deposit. | [AsyncRoute.sol](contracts/src/AsyncRoute.sol) `confirmInvestment()`, `setPolicy()` |
| **Cross-Chain Origin Spoofing** | Target vault strictly verifies `msg.sender == config.messenger`, `sourceChain == config.otherChain`, and `originSender == peer` (and `config.bridge` + `config.otherBridge` for ICTT tokens). | [AsyncRoute.sol](contracts/src/AsyncRoute.sol) `receiveTeleporterMessage()`, `receiveTokens()` |
| **Operator Custody / Escalation** | Operator can **only** invoke `automate()` within active `revision`, `limit`, `minNet`, `expiry`, and `reserve`. Operator cannot alter policy, choose recipients, or call `withdraw()`. Owner can call `revokePolicy()` at any instant. | [AsyncRoute.sol](contracts/src/AsyncRoute.sol) `ownerOnly`, `revokePolicy()`, `withdraw()` |
| **Slippage / Share Inflation** | Enforces `minShares` on ERC-4626 `deposit()` and `minAssets` on `redeem()`; fallback tokens route directly to `config.fallbackRecipient` (the treasury owner). | [AsyncRoute.sol](contracts/src/AsyncRoute.sol) `invest()`, `returnFunds()` |
| **Double-Send & Stale Chain Head** | Web clients verify source/target head freshness (`isRecentRouteBlock`), run pre-send `eth_call` simulation, enforce a `localStorage` pending-receipt lock, and block re-submission while `Outbound (1)` or `Returning (4)`. | [LivePanel.tsx](apps/web/LivePanel.tsx), [Panel.tsx](apps/web/Panel.tsx) |
| **RPC Proxy Abuse (Write / DoS)** | Vercel serverless Dispatch proxy allows `POST` JSON-RPC 2.0 read methods only (`<= 16KB`, `<= 16` batch items), allowlists only the two Dispatch contract addresses for `eth_call`, and caps `eth_getLogs` spans to `< 100` blocks. | [api/dispatch-rpc.ts](api/dispatch-rpc.ts), [dispatch-rpc.test.ts](services/dispatch-rpc.test.ts) |

---

## Verified Live Avalanche On-Chain Proofs

AWIS integrates and verifies real on-chain contracts across **three Avalanche networks**: **C-Chain Mainnet (`43114`)** (read-only live USDT yield & gas feeds), **Fuji C-Chain (`43113`)**, and **Dispatch Testnet L1 (`779672`)** (registered in [`apps/web/public/testnet-deployments.json`](apps/web/public/testnet-deployments.json)).

### Deployed & Observed Contract Registry

| Network | Chain ID | Component | Address | Explorer |
|---|---:|---|---|---|
| **Avalanche C-Chain** | `43114` | Native USDT Token | `0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7` | [Snowtrace ↗](https://snowtrace.io/address/0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7) |
| **Avalanche C-Chain** | `43114` | Aave V3 Pool (Read-Only Feed) | `0x794a61358D6845594F94dc1DB02A252b5b4814aD` | [Snowtrace ↗](https://snowtrace.io/address/0x794a61358D6845594F94dc1DB02A252b5b4814aD) |
| **Avalanche C-Chain** | `43114` | BENQI `qiUSDTn` (Read-Only Feed) | `0xd8fcDa6ec4Bdc547C0827B8804e89aCd817d56EF` | [Snowtrace ↗](https://snowtrace.io/address/0xd8fcDa6ec4Bdc547C0827B8804e89aCd817d56EF) |
| **Avalanche Fuji** | `43113` | Source Vault (`AsyncRoute.sol`) | `0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374` | [Snowtrace ↗](https://testnet.snowtrace.io/address/0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374) |
| **Avalanche Dispatch** | `779672` | Target Vault (`AsyncRoute.sol`) | `0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce` | [Subnets Explorer ↗](https://subnets-test.avax.network/dispatch/address/0x4ca4a300d18f7f1f6889e923e1c32db4cf1a55ce) |
| **Avalanche Dispatch** | `779672` | Test ERC-4626 Pool (`TestnetPool.sol`) | `0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374` | [Subnets Explorer ↗](https://subnets-test.avax.network/dispatch/address/0x7410da9d37bdb30f46e6dd1c3c1972745a8fa374) |
| **Avalanche Fuji** | `43113` | Aave V3 Fuji Pool (Source Benchmark) | `0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40` | [Snowtrace ↗](https://testnet.snowtrace.io/address/0x8B9b2AF4afB389b4a70A474dfD4AdCD4a302bb40) |
| **Avalanche Fuji** | `43113` | Test USDC Token | `0x5425890298aed601595a70AB815c96711a31Bc65` | [Snowtrace ↗](https://testnet.snowtrace.io/address/0x5425890298aed601595a70AB815c96711a31Bc65) |
| **Avalanche Dispatch** | `779672` | Wrapped Test USDC (ICTT Remote) | `0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99` | [Subnets Explorer ↗](https://subnets-test.avax.network/dispatch/address/0xaf1bdce8b343dc0a34dd78919a78cccd0e4a7e99) |
| **Avalanche Fuji** | `43113` | Treasury Owner Account | `0xe5a5fD12e3f9360838A5FD36372499db5999C041` | [Snowtrace ↗](https://testnet.snowtrace.io/address/0xe5a5fD12e3f9360838A5FD36372499db5999C041) |

### C-Chain Mainnet Verified Gas Calibration Receipts (`services/usdt-gas-samples.ts`)

| Protocol | Approve Gas | Supply Gas | Withdraw Gas | Total 3-Step Gas |
|---|---:|---:|---:|---:|
| **Aave V3** | [53,944 ↗](https://snowtrace.io/tx/0x71b6bdc503524e5de0f02382e98535da4bf6e5b6367bf92b2c4562923ae02412) | [258,091 ↗](https://snowtrace.io/tx/0x0ac8202a459f0baf6bfb636af819d1af4c836de678de2e54885049821e6f02c4) | [206,115 ↗](https://snowtrace.io/tx/0x0d83b1d8d86ea120373adf3bb21815d5856f302d6c2c8d5003bafceaeef54c98) | **518,150 gas** |
| **BENQI `qiUSDTn`** | [36,508 ↗](https://snowtrace.io/tx/0x19b8f034938cd1fd8495700a56c8d69e6d407244d2027eed4d432152cca5476) | [217,986 ↗](https://snowtrace.io/tx/0x5ad2f12a3007ad05d8e0f75ff0d9f041ba15b16ba495a70df2b3108f88296f20) | [499,081 ↗](https://snowtrace.io/tx/0x3f5054c658a66c6c75e2a54e2904825ae01c82858d680839e496b263b743a32c) | **753,575 gas** |

### Completed Live Round-Trip Receipts (Dec 4–5, 2026)

> **Reconciliation:** Starting treasury balance `20.00 test USDC` → `0.10 test USDC` bridged, deposited into Dispatch ERC-4626 pool, redeemed, bridged back, and withdrawn (both manually and via encrypted-keystore continuous operator with policy revocation), plus a real **Aave V3 Fuji** source-chain supply/withdraw round-trip → Ending treasury balance **`20.00 test USDC`**, open principal **`0`**. Outbound token delivery completed in **3 seconds** across Fuji → Dispatch. Full gas & block accounting in [`docs/TESTNET-RUN.md`](docs/TESTNET-RUN.md) and [`docs/MVP-ACCEPTANCE.md`](docs/MVP-ACCEPTANCE.md).

| Stage | Network & Block | Transaction Receipt |
|---|---|---|
| **A1 · Mutual Peer Binding** | Dispatch `34961` / Fuji `62081403` | [Dispatch bind ↗](https://subnets-test.avax.network/dispatch/tx/0x8690943a938ff3660d5f251a8849e3cf37597bde8c99c8bcabf921eaa5bbcf13) |
| **A2 · Manual Outbound (`0.1 USDC`)** | Fuji `62088955` | [Fuji send ↗](https://testnet.snowtrace.io/tx/0x242be6e3697c9307d4cbaba958cd007d90816a0d64c3dbe20eaaadf301f883ab) |
| **A3 · ICM Command & ICTT Delivery** | Dispatch `34962`–`34963` (`+3s`) | [ICM Cmd ↗](https://subnets-test.avax.network/dispatch/tx/0xcd9d5a6a1bf163ce230d321157af62463651d2a430458716bd279c1f74ef2faf) · [ICTT Token ↗](https://subnets-test.avax.network/dispatch/tx/0x77f564d3150ad0f4ff2ae6b6a582ca35a73b5f12b830bb8613afdd6847f22c40) |
| **A4 · Dispatch ERC-4626 Invest** | Dispatch `34964` | [ERC-4626 invest ↗](https://subnets-test.avax.network/dispatch/tx/0x4c0462358e61c72a450516724c3dc1d15d1addaacecb2f582e2634c3f88fb42c) |
| **A5 · Redeem & Bridge Return** | Dispatch `34965` → Fuji `62089234` | [Dispatch exit ↗](https://subnets-test.avax.network/dispatch/tx/0x76c1874687bb6375d18857c43074a18aa2ccf34d67fc54d7bd042a5688f610ef) · [Fuji delivery ↗](https://testnet.snowtrace.io/tx/0x34408de781c48cbf99e792526cce90101046528a316c3c92b7b434cc3acd42b2) |
| **A6 · Treasury Withdrawal** | Fuji `62089342` | [Fuji withdraw ↗](https://testnet.snowtrace.io/tx/0x93a1f16931bd0a9ba49642a8c658873cef5fa537f5928c0f9576c3949f61f765) |
| **B1 · ICM Pool Confirmation** | Dispatch `34966` → Fuji `62089484` | [Dispatch ack ↗](https://subnets-test.avax.network/dispatch/tx/0xfcac761b9d50fe964000d69de35314e1d5ec74d6bac7463a58e268f0a0b985b7) · [Fuji confirmedPool ↗](https://testnet.snowtrace.io/tx/0x56b328eb77164350f82b5e85dc583aa172dcc3c00df5748335532ec9dedb684d) |
| **B2 · Operator Policy Revision 1** | Fuji `62090153` | [Fuji setPolicy ↗](https://testnet.snowtrace.io/tx/0x5e6a8fb909be9e5b8e65e799a53e60926c9666059afa89a065f4d71608f6aaea) |
| **B3 · Operator Technical Round-Trip** | Fuji `62090746` → Dispatch → Fuji | [Fuji automate ↗](https://testnet.snowtrace.io/tx/0x09f4222cf7908cb9f495457a38dd42c8340b4ae89143ae0207e66d1f29d327fb) · [Invest ↗](https://subnets-test.avax.network/dispatch/tx/0x60741a3da5d25fe0d1051b0625c88c619e66fe007048910f96fbb03dcd86774c) · [Exit ↗](https://subnets-test.avax.network/dispatch/tx/0xf1fa1dd7531b7038f3402364c0fb8263de207784700c8cb420487d84e63ea11e) · [Withdraw ↗](https://testnet.snowtrace.io/tx/0x5fcd6af5eb72e12a9c04dcc659162211a78c6684247542720861902dbb66e1fc) |
| **B4 · Continuous Operator & Policy Revoke** | Fuji `62106141`–`62106207` / Dispatch `34978` | [Revoke ↗](https://testnet.snowtrace.io/tx/0x565681d226bc05c82ed7d4d5fd2d828604addeddd819b253e1bc7d25aa85929a) · [Dispatch exit ↗](https://subnets-test.avax.network/dispatch/tx/0x78ad6a98c4898d5d0d87f46478c34820ae3023e449bc6b07ba78e85507fd77d3) · [Fuji delivery ↗](https://testnet.snowtrace.io/tx/0x42f1abc1610ba986d7cf4e3b4bc086cefdd32235cb241a96b93e542a6ce98b4f) · [Withdraw ↗](https://testnet.snowtrace.io/tx/0x3b993098b49322fb60f1fc92629c691acbb471b3e86da4177ed9e0f5e71f833f) |
| **C1 · Aave V3 Fuji Source Round-Trip** | Fuji `62107558`–`62107662` (`448,314 gas`) | [Approve ↗](https://testnet.snowtrace.io/tx/0x6457863d8c05785833ce37e5957af536146b75901c56563e616f2d18126aa14a) · [Supply 0.1 USDC ↗](https://testnet.snowtrace.io/tx/0x86e9c839cb3a8e24e1e0f810cbf89ad8ce5ed6a660e86f55b97273fed24af6e5) · [Withdraw 0.1 USDC ↗](https://testnet.snowtrace.io/tx/0xd3331a2c95512613ceff136ad6562c8172b46fc500b99a7fd4e5c3c6af108a17) |

---

## Repository Structure

```text
awis-mvp/
├── .github/workflows/
│   └── ci.yml                      # GitHub Actions CI: npm ci + full npm test (tsc, Vite, 17 Node, 10 Foundry)
├── api/
│   └── dispatch-rpc.ts             # Hardened Vercel serverless Dispatch read-only batched RPC proxy
├── vercel.json                     # Vercel Vite production build & routing configuration
├── contracts/                      # Foundry Solidity 0.8.30 workspace (OpenZeppelin 5.4.0)
│   ├── src/
│   │   ├── AsyncRoute.sol          # Core cross-chain ICM/ICTT vault + 6-stage FSM + versioned operator policy
│   │   ├── Treasury.sol            # Single-chain ERC-4626 reserve-enforcing vault + guardian pause
│   │   └── TestnetPool.sol         # Dispatch ERC-4626 test yield pool
│   └── test/
│       ├── AsyncRoute.t.sol        # 4 cross-chain lifecycle, policy concurrency, origin spoofing & rejection tests
│       └── Treasury.t.sol          # 6 reserve rollback, quote approval, gain/loss rounding & permission tests
├── services/                       # TypeScript core engine, mainnet yield feeds, operators & test suites
│   ├── decision.ts / decision.test.ts             # Pure BigInt deterministic quote engine & unit tests
│   ├── usdt-yield.ts / usdt-yield.test.ts         # Live C-Chain Aave V3 vs BENQI net-yield ranking & tests
│   ├── usdt-gas.ts / usdt-gas-samples.ts          # Chainlink FX gas pricing + 6 verified Snowtrace gas receipts
│   ├── economic-route.ts / economic-route.test.ts # Multi-option wallet vs Aave Fuji vs cross-chain evaluator
│   ├── aave-fuji-observation.ts                   # On-chain Aave V3 Fuji reserve & APY reader
│   ├── route-economics-check.ts / *.test.ts       # Live economics & partial-RPC readiness verifier
│   ├── dispatch-rpc.test.ts                       # Unit tests for api/dispatch-rpc.ts proxy allowlist & limits
│   ├── hackathon-demo.ts                          # Single-command end-to-end hackathon demo runner
│   ├── operator.ts / testnet-operator.ts          # Stateless & continuous encrypted-keystore operators
│   ├── route-operator.ts / operator-submission.ts # Nonce/journal-safe submission & crash-restart recovery
│   ├── route-operator.acceptance.ts               # Anvil acceptance suite for continuous operator & restart
│   ├── automation.acceptance.ts                   # Automated local A/B/C acceptance suite
│   ├── panel-local.ts / check-route.ts            # Local Anvil two-endpoint launcher & live RPC checker
│   ├── testnet-run.ts / testnet-operator-demo.ts  # Journaled Fuji–Dispatch runner & policy rev 1 preparer
│   ├── startup.test.ts                            # Production build & HTTP serving smoke tests
│   └── panel.browser.ts / phase9.browser.ts       # Playwright desktop (1280px) & mobile (390px) E2E suites
├── apps/web/                       # React 19 + Vite 6 + viem v2 Unified 4-View Frontend
│   ├── vite.config.ts              # Vendor chunk splitting (vendor-react, vendor-web3)
│   ├── main.tsx                    # Client router: / · ?usdt · ?testnet · ?app
│   ├── LandingPage.tsx             # 5-act landing experience with live decide.ts simulator & contracts table
│   ├── UsdtYieldDemo.tsx           # Live Avalanche C-Chain (43114) Aave V3 vs BENQI yield terminal
│   ├── LivePanel.tsx               # Live Fuji ↔ Dispatch ICM/ICTT treasury terminal
│   ├── NetworkPolicy.tsx           # On-chain operator policy & ICM pool confirmation panel
│   ├── Panel.tsx / Automation.tsx  # Local Anvil 31337 sandbox terminal & policy automation UI
│   ├── TestnetHistory.tsx          # On-demand Fuji/Dispatch event log reader
│   ├── ui.tsx / LiquidGlass.tsx    # Shared 4-page navigation, BrandMark, PhaseStepper & glass defs
│   ├── panel.css                   # Unified Alpine obsidian, Avalanche crimson & hairline terminal styles
│   ├── components/ui/              # WebGL2 & interactive parallax/mosaic/optical-blinds components
│   └── public/                     # Local brand assets (favicon.svg, awis-logo.svg, Alpine art, deployments JSON)
└── docs/                           # Architecture, acceptance evidence, receipts & media assets
    ├── ARCHITECTURE.md / PRODUCT.md / ROUTE.md / POOLS.md
    ├── TESTNET-RUN.md / MVP-ACCEPTANCE.md / HANDOFF.md
    └── assets/                     # Brand banner, 4 live UI preview screenshots & Turkish demo video (.mp4/.srt)
```

---

## Quickstart & Verification

### Prerequisites
- **Node.js `22.15.1`** (`npm 10.9.2`) — see [`.nvmrc`](.nvmrc)
- **Foundry** (`forge` & `anvil` on `PATH`)

### 1. Install & Run Full Verification Suite (`tsc` + `vite build` + Node Tests + Foundry Tests)
```sh
npm ci
npm test
```
Expected result:
- `tsc --noEmit && vite build apps/web` succeeds cleanly
- **17 / 17 Node unit & build tests** pass, including the USDT comparison, the read-only Dispatch endpoint, and the route report when one RPC is unavailable.
- **10 / 10 Foundry tests** pass (`Treasury.t.sol` + `AsyncRoute.t.sol`)

### 2. Run the Web Application (or Visit Live Vercel Deployment)
```sh
npm run dev
```
Live deployment (**[awis-mvp.vercel.app](https://awis-mvp.vercel.app/)**) or local dev (`http://localhost:5173`):
- `/` — **Landing Page** (`awis` Alpine Parallax Hero, 3D Architecture, Live `decide.ts` Simulator, 6-Stage Rail, Verified Contracts, Proof Gallery, Optical Blinds CTA)
- `/?usdt` — **Live Avalanche C-Chain Mainnet (`43114`) USDT Yield Terminal** (Aave V3 vs. BENQI + Chainlink gas net ranking)
- `/?testnet` — **Live Avalanche Fuji ↔ Dispatch Testnet Treasury Terminal**
- `/?app` — **Local Anvil 31337 Sandbox & Automation Terminal**

### Vercel & Read-Only Dispatch Proxy

Use the repository root as the Vercel project root (`vercel.json`). The checked-in configuration installs the lockfile, runs `npm run build`, and serves `apps/web/dist` alongside the hardened read-only serverless proxy [`api/dispatch-rpc.ts`](api/dispatch-rpc.ts). Vercel manages the Node.js 22 patch version, while local development and GitHub Actions CI use `.nvmrc`.

### 3. Single-Command Hackathon Decision Demo
```sh
npm run demo:hackathon
```
Runs three deterministic local scenarios at the same amount and horizon (`taşıma öner` under low fees, `yerinde kal` under high fees, and `veri yetersiz` on missing cost feeds) with zero execution calls emitted.

### 4. Run the Full Local End-to-End Automation Demo (3 Terminals)
```sh
# Terminal 1 — Launches Anvil 31337 + deploys Token, ERC-4626 Pool, Home/Remote Vaults & Relayer
npm run panel:local

# Terminal 2 — Runs stateless policy-bounded operator against local deployment
npm run operator

# Terminal 3 — Runs Vite web interface (open http://localhost:5173/?app)
npm run dev
```

### 4. Run Automated Local A/B/C & Continuous Operator Acceptance Suites
```sh
# With `npm run panel:local` active in Terminal 1 (without Terminal 2 operator):
npm run test:automation
npm run test:route-operator
```
Verifies: **(A)** Manual deposit/invest/return/withdraw (`1000 TEST` reconciled), **(B)** Policy Rev 1 operator allocation (`100 TEST` within `150 TEST` limit) + encrypted-keystore pre-receipt crash/restart recovery, and **(C)** Blocking on high fees (`10 TEST/leg`), stale data (`600s > 300s`), limit breach, and instant `revokePolicy()` kill-switch.

### 5. Live Avalanche Testnet Inspection, Route Economics & Continuous Operator
```sh
# Read-only RPC deployment & route economics check (Wallet vs. Aave V3 Fuji vs. Dispatch)
npm run route:check
npm run route:economics
node --experimental-strip-types services/operator.ts --testnet

# Continuous encrypted-keystore testnet operator (read-only inspection & unsigned policy review)
npm run testnet:operator -- --once
npm run testnet:operator -- --review --operator=<operator-public-address>
```
> Keystore files (`AWIS_KEYSTORE_FILE`, `AWIS_KEYSTORE_PASSWORD_FILE`) must always reside **outside** the repository with restricted OS permissions. In default economic mode, missing market FX/fee/yield feeds fail closed with `veri yetersiz`.

---

## Current Scope vs. Production Pilot Readiness

AWIS maintains strict transparency between **verified MVP evidence** and **remaining mainnet pilot milestones** (detailed in [`docs/HANDOFF.md`](docs/HANDOFF.md)):

- **Verified & Proven Today:**
  - Single-chain & cross-chain reserve-enforcing vaults (`Treasury.sol`, `AsyncRoute.sol`) with **10/10 Foundry tests**.
  - Pure `BigInt` deterministic quote & multi-option comparison engine (`decision.ts`, `economic-route.ts`, `usdt-yield.ts`) with fail-closed `'veri yetersiz'` safety and **17/17 Node unit & integration tests**.
  - Live **Avalanche C-Chain Mainnet (`43114`)** read-only USDT net-yield terminal (`/?usdt`) comparing Aave V3 vs. BENQI `qiUSDTn` with Chainlink FX & 6 verified Snowtrace gas sample receipts.
  - Real completed Fuji (`43113`) ↔ Dispatch (`779672`) manual and encrypted-keystore continuous operator round-trips with policy revocation via live Avalanche ICM/ICTT relayers (`20.00` → `20.00 test USDC`, `0` open principal).
  - Real completed **Aave V3 Fuji** source-chain treasury round-trip (`0.1 test USDC` approve/supply/withdraw, `20 → 19.9 → 20 test USDC`, `448,314 gas`).
  - Active GitHub Actions CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)), Vercel live deployment ([`awis-mvp.vercel.app`](https://awis-mvp.vercel.app/)), hardened read-only Dispatch RPC proxy ([`api/dispatch-rpc.ts`](api/dispatch-rpc.ts)), and responsive 4-view React 19 frontend verified across `1440px`, `1280px`, and `390px`.
  - Full local A/B/C automation, pre-receipt crash-restart recovery (`test:route-operator`), and deterministic rejection proofs.
- **Next Milestones for Mainnet Pilot:**
  1. Connect a live production destination-chain ERC-4626 yield source & verified real-time relayer-fee oracle feeds to enable autonomous cross-chain economic execution beyond `veri yetersiz`.
  2. Migrate the encrypted-keystore operator signer to HSM/KMS or MPC infrastructure for institutional custody.
  3. Complete independent external smart contract audit prior to mainnet treasury TVL onboarding.

---

## Hackathon · Üç dakikalık Türkçe demo

Güncel USDT havuzlarını göstermek için `npm run dev` ile açılan sitede **USDT getiri demosu** bağlantısını seçin (`?usdt`). Tutarı ve 1–365 gün arasındaki vadeyi değiştirince Aave V3 ve BENQI qiUSDTn tahmini USDT kazancına göre sıralanır. Her iki havuz da Avalanche C-Chain ana ağındaki aynı yerel USDT’yi kullanır. Brüt tahmin güncel arz APR’sini vade boyunca doğrusal uygular. Net sıralama geçmiş izin, yatırma ve çekim makbuzlarından ölçülen gas kullanımı ile güncel gas fiyatı ve Chainlink kurlarını kullanır. Otomatik masraf eksikse elle girilebilir. Bir uygun havuzun masrafı hâlâ eksikse karşılaştırma brüttür. Bu ekran salt okunur çalışır. [USDT kaynakları ve makbuzlar](docs/POOLS.md#usdt-getiri-demosu)

1. İlk dakikada USDT ekranında 1.000 USDT için vadeyi 7 ve 30 gün arasında değiştirin. Her havuzun tahmini masrafını ve net kazancını gösterin. **Toplam işlem masrafı** altında kaynakları açın.
2. İkinci dakikada üç karar örneğini komut satırından çalıştırın. Kaynak stratejide kalma koşulunu ve eksik verinin gönderimi nasıl durdurduğunu gösterin.
3. Son dakikada Fuji–Dispatch teknik gidiş-dönüş makbuzlarını ve Fuji’deki bağımsız Aave yatırma/çekme makbuzlarını açın. [Test ağı makbuzları](docs/TESTNET-RUN.md)

AWIS, hazinenin ödeme rezervini koruyarak hangi rotanın masraflardan sonra avantajlı olduğunu değerlendirir. Hazine ilk tahsisi onaylar ve operatör yetkisini havuz, toplam açık anapara ve süreyle sınırlar. Kaynak, hedef ve dönüş durumları aynı pozisyon kimliğiyle izlenir.

- `npm run demo:hackathon` aynı tutar ve vadede üç yerel varsayımı gösterir. Düşük giderde `taşıma öner`, yüksek giderde `yerinde kal`, eksik gider verisinde `veri yetersiz`. Çıktıda işlem çağrısı yok.
- `npm run route:economics` Fuji ve Dispatch verilerini okur. `comparison` alanında cüzdan, Aave Fuji ve Dispatch görünüyor. `history` ve `aaveHistory` alanları tamamlanan test ağı makbuzlarını gösteriyor. Dispatch için doğrulanmış ekonomik veri eksikse karar `veri yetersiz`, `calls` değeri `null` olur. RPC yanıtı gecikirse daha önce doğrulanan karşılaştırma örneğini ve makbuzları açın. [Karşılaştırma örneği](docs/ROUTE.md#üç-seçenekli-karşılaştırma-ve-gas-kanıtı) · [İşlem makbuzları](docs/TESTNET-RUN.md)

Önce `npm ci` ve `npm test` çalıştırın. Yeni Anvil oturumu için iki PowerShell terminalinde proje kökünden aynı `PANEL_DELIVERY_PAUSE_FILE` değerini ayarlayın. İlk terminal fixture'ı açar. İkinci terminalde fixture hazır olduktan sonra kabul komutunu çalıştırın.

```powershell
# Terminal 1
New-Item -ItemType Directory -Force .phase12 | Out-Null
$env:PANEL_DELIVERY_PAUSE_FILE = '.phase12/phase13-delivery.pause'
npm run panel:local
```

```powershell
# Terminal 2
$env:PANEL_DELIVERY_PAUSE_FILE = '.phase12/phase13-delivery.pause'
npm run test:route-operator
```

Test ayrı şifreli fixture imzalayıcısı ile çalışır. Kaynak tahsisi zincire yazıldıktan sonra hedef teslimatı bekletilir ve yeni Node süreci aynı pozisyonu arar. Her koşum yeni yerel makbuzlar üretir. Fuji ve Dispatch ön kontrolü için `node --experimental-strip-types services/testnet-operator.ts --review --operator=<açık-adres>` salt okunur durum ve imzasız istekleri verir.

## 3-Minute Jury Demo Walkthrough

> **Recorded Presentation (Turkish, 2:25):** [`docs/assets/awis-presentation-tr.mp4`](docs/assets/awis-presentation-tr.mp4) · Subtitles: [`docs/assets/awis-presentation-tr.srt`](docs/assets/awis-presentation-tr.srt)

| Time | Screen | Key Talking Points & Proof |
|---|---|---|
| **0:00 – 0:40** | `/` → `/?usdt` | Open **[awis-mvp.vercel.app](https://awis-mvp.vercel.app/)** (`awis` Alpine parallax + live `decide.ts` simulator), then switch to **Canlı USDT** (`/?usdt`). Toggle `1.000 USDT` (negative net → `Cüzdanda Kal`) vs `50.000 USDT` (`+179+ USDT` net green leader on BENQI vs Aave V3) backed by live C-Chain (`43114`) RPC & Chainlink gas quotes. |
| **0:40 – 1:25** | `/?testnet` + [`TESTNET-RUN.md`](docs/TESTNET-RUN.md) | Switch via top segmented nav to **Fuji ↔ Dispatch** (`/?testnet`). Show Fuji balance (`20 USDC`), fail-closed **`veri yetersiz`** badge proving AWIS never fabricates rates, 3-second outbound ICTT delivery, ICM pool confirmation, continuous operator policy revoke, and Aave V3 Fuji round-trip receipts on Snowtrace & Subnets Explorer. |
| **1:25 – 2:10** | `/?app` (`panel:local`) | Switch to **Yerel 31337** (`/?app`). Connect test wallet (`1000 TEST`), compare routes (`decide.ts`), sign allocation, invest in ERC-4626 Pool B, recall, and withdraw back to `1000 TEST`. |
| **2:10 – 3:00** | CLI (`demo:hackathon` + `test:automation` + `test:route-operator`) | Run `npm run demo:hackathon` (low-fee move, high-fee stay, missing-data fail-closed) and `npm run test:automation` / `npm run test:route-operator` to prove policy limits, stale-data rejection (`600s > 300s`), pre-receipt crash-restart recovery, and instant `revokePolicy()`. |

---

## Additional Documentation

- [Product Scope (`docs/PRODUCT.md`)](docs/PRODUCT.md)
- [Architectural Decisions (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)
- [Cross-Chain Route & Feasibility (`docs/ROUTE.md`)](docs/ROUTE.md)
- [Mainnet USDT Pool Sources & Gas Proofs (`docs/POOLS.md`)](docs/POOLS.md)
- [Live Fuji–Dispatch & Aave V3 Fuji Receipts (`docs/TESTNET-RUN.md`)](docs/TESTNET-RUN.md)
- [MVP Acceptance Evidence (`docs/MVP-ACCEPTANCE.md`)](docs/MVP-ACCEPTANCE.md)
- [Current Status & Pilot Roadmap (`docs/HANDOFF.md`)](docs/HANDOFF.md)

---

## Verifier Checklist

Direct claim-to-evidence index for technical reviewers and automated evaluation pipelines:

| Claim | Source of Truth | Verification Command / Live Proof |
|---|---|---|
| Atomic on-chain payment reserve check | [`contracts/src/AsyncRoute.sol`](contracts/src/AsyncRoute.sol), [`contracts/src/Treasury.sol`](contracts/src/Treasury.sol) | `forge test --root contracts` (`testRollback`, `testAssetFirstAndReturn`) |
| Policy-bounded automation, concurrency cap & instant kill-switch | [`contracts/src/AsyncRoute.sol`](contracts/src/AsyncRoute.sol) (`setPolicy`, `automate`, `revokePolicy`) | `forge test --root contracts` (`testPolicyConcurrencyLossAndRevocation`) |
| Cross-chain origin & bridge authentication | [`contracts/src/AsyncRoute.sol`](contracts/src/AsyncRoute.sol) (`receiveTeleporterMessage`, `receiveTokens`) | `forge test --root contracts` (`testRejectWrongOrigin`) |
| Zero-float `BigInt` conservative decision math & fail-closed `veri yetersiz` | [`services/decision.ts`](services/decision.ts), [`services/economic-route.ts`](services/economic-route.ts) | `npm test` + `npm run demo:hackathon` |
| Live Avalanche C-Chain (`43114`) Aave V3 vs BENQI net-yield ranking | [`services/usdt-yield.ts`](services/usdt-yield.ts), [`apps/web/UsdtYieldDemo.tsx`](apps/web/UsdtYieldDemo.tsx) | [awis-mvp.vercel.app/?usdt ↗](https://awis-mvp.vercel.app/?usdt) + `services/usdt-yield.test.ts` |
| Hardened read-only Dispatch RPC proxy | [`api/dispatch-rpc.ts`](api/dispatch-rpc.ts) | `services/dispatch-rpc.test.ts` (rejects writes, >16KB, >16 batch, >=100 blocks) |
| Live Fuji ↔ Dispatch round-trip & continuous operator revoke | [`docs/TESTNET-RUN.md`](docs/TESTNET-RUN.md), [`apps/web/public/testnet-deployments.json`](apps/web/public/testnet-deployments.json) | [Fuji Send ↗](https://testnet.snowtrace.io/tx/0x242be6e3697c9307d4cbaba958cd007d90816a0d64c3dbe20eaaadf301f883ab) · [Revoke ↗](https://testnet.snowtrace.io/tx/0x565681d226bc05c82ed7d4d5fd2d828604addeddd819b253e1bc7d25aa85929a) · [Withdraw ↗](https://testnet.snowtrace.io/tx/0x3b993098b49322fb60f1fc92629c691acbb471b3e86da4177ed9e0f5e71f833f) |
| Live Aave V3 Fuji source-chain round-trip (`448,314 gas`) | [`services/aave-fuji-observation.ts`](services/aave-fuji-observation.ts), [`docs/TESTNET-RUN.md`](docs/TESTNET-RUN.md) | [Supply ↗](https://testnet.snowtrace.io/tx/0x86e9c839cb3a8e24e1e0f810cbf89ad8ce5ed6a660e86f55b97273fed24af6e5) · [Withdraw ↗](https://testnet.snowtrace.io/tx/0xd3331a2c95512613ceff136ad6562c8172b46fc500b99a7fd4e5c3c6af108a17) |
| Full automated CI & build integrity | [`.github/workflows/ci.yml`](.github/workflows/ci.yml), [`vercel.json`](vercel.json) | `npm ci && npm test` (17/17 Node + 10/10 Foundry + `tsc` + `vite build`) |

---

## Team & Contributors

Built collaboratively by a 3-person engineering team:

| Contributor | GitHub | Focus Areas |
|---|---|---|
| **Samet Ergüç** | [@Sametergucc](https://github.com/Sametergucc) | Smart Contracts (`AsyncRoute.sol`, `Treasury.sol`), Avalanche ICM/ICTT Cross-Chain Protocol, Decision Engine, Testnet Operators & CI |
| **Uğur Coşkun** | [@ugurrcoskun](https://github.com/ugurrcoskun) | Frontend Architecture, Unified 4-View Terminal UI/UX, WebGL2 Visual Components & Integration |
| **Zeynep Gül Özataş** | [@zeynepozatass](https://github.com/zeynepozatass) | Frontend Collaboration, Interface Design & Project Documentation |
