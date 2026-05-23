# Oryx Studio / Oryx Runtime

Oryx is a Windows desktop HMI product moving toward commercial pilot quality for factory end users.

## Product Split

- **Oryx Studio**: project authoring, screen editing, tags, connections, alarms, trends, validation, and runtime bundle export.
- **Oryx Runtime**: plant-floor operation, login, role-based write protection, tag quality, diagnostics, alarms, audit log, and SQLite historian.

## Commercial Pilot Foundations

- `.oryx` project package with `schemaVersion`, migration defaults, runtime profiles, users/roles, deployment profiles, and LS XGK/XGT presets.
- Driver contract with `connect`, `disconnect`, `read`, `write`, `health`, diagnostics, reconnect counters, latency, stale tag reporting, and last-good scan timestamps.
- Driver implementations for `SimulatedDriver`, `XgtTcpDriver`, `ModbusTcpDriver`, and `ModbusRtuDriver`.
- Runtime safety policy: writable tags require login, role permission, confirmation, and audit logging.
- Offline license file loading through `.oryxlic` / JSON files, machine binding checks, optional RSA-SHA256 signature verification, and feature flags.
- SQLite runtime store for historian and audit data, historian retention, DB size reporting, and audit hash-chain verification.
- LS XGK hardware smoke tests read `D200` and `D202` through XGT Server when `config/ls-xgk.test.json` is present; write tests stay read-only unless `safeWriteAddress` and `allowWrite=true` are explicitly configured.
- Runtime soak verification writes memory, scan, latency, DB size, alarm, and driver-health evidence to `artifacts/soak/runtime-soak-report.json`.
- NSIS installer configuration through `electron-builder`.

## 21 CFR Part 11 Support Scope

Oryx Runtime now treats alarm events, tag writes, runtime start/stop events, audit events, electronic signatures, and exported records as the first Part 11 electronic-record scope.

- Append-only audit events include sequence numbers, UTC timestamp, timezone, workstation, user, role, result, previous hash, and event hash.
- Audit verification detects hash-chain tampering through `window.oryx.audit.verify()`.
- Electronic records use canonical JSON SHA-256 record hashes and a hash chain.
- PLC/tag writes require electronic signature credentials when the runtime write policy requires confirmation.
- Electronic signatures store printed name, date/time, meaning, reason, linked record id, linked record hash, and signature hash.
- Runtime account controls include unique IDs, salted PBKDF2 password hashes for new password changes, legacy SHA-256 compatibility, password expiry fields, failed-login tracking, account lockout, manual lock/unlock, and password change API.
- Electronic record export writes human-readable JSON or CSV files under the Runtime app data `part11-exports` directory and records the export event.

Validation package templates are provided in `docs/validation/`:

- `URS.md`
- `FRS.md`
- `Part11-Compliance-Matrix.md`
- `Risk-Assessment.md`
- `Traceability-Matrix.md`
- `IQ-Protocol.md`
- `OQ-Protocol.md`
- `SOP-Electronic-Records-Signatures.md`

## M2I-Reference Studio UX

Oryx Studio now uses M2I TOP Design Studio as a workflow reference, without copying its UI or branding. The first implementation adds:

- TIA/M2I/InTouch-inspired dark Studio shell with ribbon commands, Project Explorer, Object Library, central Screen Editor, Properties Inspector, Output, Tag Watch, and Search panels.
- `.oryx` schema v3 foundations for screen types, symbols, templates, tag groups, UDTs, resources, recipes, reports, localization tables, dock layout, shortcuts, validation runs, and visual evidence.
- Screen Manager, Tag Browser, Symbol Library, Command Palette, and Validation Center editor tabs.
- Searchable Object Library, canvas toolbar, snap-grid canvas, resize/rotation selection handles, and binding badges.
- Inspector tabs for Basic, Binding, Style, Conditions, Effects, Actions, Security, and Localization.
- A shared object rule engine for bit/word/string/event conditions, visual effects, and tag write actions.
- Oryx Script v1: sandboxed JavaScript-style scripts saved in the project, selectable from every object's Action tab, and executed in Preview/Runtime through the same tag write and navigation path.
- Script API is intentionally limited to `tags.read/write/quality`, `screen.open/setColor/setText/setVisible/move/rotate`, `object.setColor/setText/setVisible/move/rotate`, `audit.log`, and runtime metadata; raw Node.js, browser globals, network, storage, timers, imports, and loops are blocked in v1.
- Tag editor search, address validation coloring, recent address helper, and output-dock search surface.
- LS XGK / generic Modbus address validation helpers and reusable symbol/template instantiation helpers.
- Visual verification script that captures Studio layouts at 1440x900 and 1920x1080 under `artifacts/visual/`.

The reference map is tracked in `docs/reference/M2I-Feature-Map.md`.

## Commands

```bash
npm install
npm run dev
npm run dev:runtime
npm run typecheck
npm test
npm run build
npm run verify
npm run verify:studio
npm run verify:workflow
npm run verify:features
npm run verify:runtime
npm run verify:hardware
npm run verify:soak
npm run verify:visual
npm run verify:release
npm run start
npm run start:runtime
```

Default sample runtime users:

- `admin` / `admin`
- `operator` / `operator`

## Scope Notes

The current code is now structured for a paid LS XGK pilot, but it is not yet a fully certified industrial product. Oryx should be described as Part 11 supportive by configuration and validated use, not as automatically compliant by installation alone. Before real factory deployment, run hardware-in-loop XGT/Modbus tests, long-duration soak tests, installer QA, signed license review, cybersecurity review, validation protocol execution, SOP approval, user training, and a safety review for every writable PLC tag.
