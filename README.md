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
    <img src="https://img.shields.io/badge/Avalanche-ICM%20%26%20ICTT-050608?style=flat-square&logo=avalanche&logoColor=white" alt="Avalanche ICM & ICTT" />
    <img src="https://img.shields.io/badge/Solidity-0.8.30-111318?style=flat-square&logo=solidity&logoColor=white" alt="Solidity 0.8.30" />
    <img src="https://img.shields.io/badge/OpenZeppelin-5.4.0%20ERC--4626-111318?style=flat-square" alt="OpenZeppelin 5.4.0 ERC-4626" />
    <img src="https://img.shields.io/badge/Foundry-10%2F10%20Passing-166534?style=flat-square" alt="Foundry 10/10 Passing" />
    <img src="https://img.shields.io/badge/Node%20Tests-5%2F5%20Passing-166534?style=flat-square" alt="Node Tests 5/5 Passing" />
    <img src="https://img.shields.io/badge/Frontend-React%2019%20%C2%B7%20Vite%206%20%C2%B7%20viem%202-111318?style=flat-square" alt="React 19 Vite 6 viem 2" />
    <img src="https://img.shields.io/badge/Fuji%20%E2%86%94%20Dispatch-Live%20Verified-065f46?style=flat-square" alt="Fuji Dispatch Live Verified" />
  </p>

  <p>
    <a href="#executive-summary--evaluation-matrix">Evaluation Matrix</a> ·
    <a href="#interface-preview">Interface Preview</a> ·
    <a href="#system-architecture">Architecture &amp; Diagrams</a> ·
    <a href="#deterministic-decision-engine">Decision Math</a> ·
    <a href="#smart-contract-security-invariants">Security Invariants</a> ·
    <a href="#verified-live-avalanche-testnet-proofs">Live Testnet Proofs</a> ·
    <a href="#quickstart--verification">Quickstart</a>
  </p>
</div>

---

## Executive Summary & Evaluation Matrix

**AWIS** solves a concrete institutional Web3 treasury problem: DAOs, protocols, and on-chain companies hold operational stablecoins on one chain (e.g., Avalanche C-Chain) to cover upcoming payroll and vendor payouts, leaving idle capital earning **0%**, while higher-yield ERC-4626 vaults exist on another Avalanche L1 (e.g., Dispatch). Moving funds manually across chains risks breaching payment reserves, losing money to hidden 4-leg bridge/gas fees, suffering bridge downtime past payment due dates, or granting unbounded custody to bots.

**AWIS eliminates every one of these failure modes through three layers working in concert:**
1. **Atomic On-Chain Reserve Enforcement (`AsyncRoute.sol` & `Treasury.sol`):** At funding time, if the treasury wallet's post-transfer balance falls even 1 base unit below the declared payment reserve, the entire transaction reverts atomically.
2. **Deterministic Conservative Decision Engine (`services/decision.ts`):** Pure `BigInt` valuation computing exact interest spread (rounded down), 4-leg FX-converted costs (`outbound`, `entry`, `exit`, `inbound`, each rounded up), bridge transit downtime, break-even seconds, and a canonical `keccak256` quote ID. Missing or stale data (`> 300s`) strictly fails closed (`veri yetersiz`).
3. **Policy-Bounded Cross-Chain Automation (`AsyncRoute.sol` + `services/operator.ts`):** After a first manual deposit is cryptographically acknowledged from the target L1 back to the source chain via **Avalanche ICM (Teleporter)**, the treasury owner can sign a versioned policy (`operator`, `limit`, `minNet`, `expiry`, `reserve`). Operators can never raise limits, redirect funds, replay quotes, bypass freshness/reserve checks, or call `withdraw()`.

| Evaluation Dimension | AWIS MVP Implementation & Verifiable Proof |
|---|---|
| **Avalanche Native Stack** | Native **Avalanche ICM (Teleporter)** cross-chain messaging (`sendCrossChainMessage`, `receiveTeleporterMessage`) + **ICTT** (`sendAndCall`, 6-arg `receiveTokens`) live between **Fuji C-Chain (`43113`)** and **Dispatch L1 (`779672`)**. |
| **Smart Contracts** | Solidity `0.8.30`, OpenZeppelin `5.4.0`, ERC-4626 vault standard. [AsyncRoute.sol](contracts/src/AsyncRoute.sol) (6-stage cross-chain state machine + versioned operator policy) & [Treasury.sol](contracts/src/Treasury.sol) (single-chain ERC-4626 vault + guardian pause). |
| **Live Testnet Verification** | **Completed real Fuji ↔ Dispatch round-trips** on Dec 4, 2026: manual deployment, ICM peer binding, `0.1 test USDC` outbound → Dispatch ERC-4626 deposit → ICM pool confirmation → Policy Rev 1 → operator-initiated allocation → full redemption & return to Fuji treasury (`20.00` start → `20.00` end, `0` outstanding). All tx hashes linked below. |
| **Deterministic Engine** | Zero floating-point math (`BigInt` only). Canonical sorted-JSON `keccak256("awis-quote-v1:" + record)` quote IDs, conservative ceiling/floor rounding, strict 300s observation freshness window, fail-closed `veri yetersiz` on incomplete public market feeds. |
| **Frontend & UX** | Zero-bloat React 19 + Vite 6 + `viem` v2 application featuring an Alpine monochrome WebGL2 landing experience (`/`), live **Fuji ↔ Dispatch Testnet Cockpit** (`/?testnet`), and **Anvil 31337 Local Sandbox** (`/?app`) with EIP-6963 wallet detection, pre-send `eth_call` simulation, and pending tx locks. |
| **Automated Verification** | `npm test` verifies TypeScript (`tsc --noEmit`), Vite production build, **5/5 Node unit & HTTP tests**, and **10/10 Foundry contract tests**. Playwright E2E scripts verify `1280px` desktop & `390px` mobile layouts with zero horizontal overflow. |

---

## Interface Preview

AWIS pairs a monochrome obsidian & brushed-titanium editorial landing page with high-contrast, institutional treasury cockpits for both live Avalanche testnets (`?testnet`) and local two-chain simulation (`?app`).

### 1. Landing Page — Layered Alpine Parallax & Live Protocol Showcase (`/`)
<img src="docs/assets/preview-landing.png" alt="AWIS Landing Page — Alpine Horizon Parallax Hero" width="100%" />

### 2. Live Avalanche Testnet Cockpit (`/?testnet` · Fuji `43113` ↔ Dispatch `779672`)
<img src="docs/assets/preview-testnet.png" alt="AWIS Testnet Cockpit — Fuji and Dispatch Live Treasury Dashboard" width="100%" />

### 3. Local EVM Two-Chain Sandbox (`/?app` · Anvil `31337`)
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

