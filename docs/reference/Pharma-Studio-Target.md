# Oryx Pharma Studio Target

Oryx의 장기 목표는 제약회사 설비에서 사용할 수 있는 HMI/SCADA Studio와 Runtime입니다. 제품 문구는 인증 또는 단독 준수 보장이 아니라, 고객사의 검증된 사용과 SOP 운영을 지원하는 방향으로 고정합니다.

## Target Standards And Principles

- ISA-101 style authoring: high-performance HMI 철학을 참고해 절제된 기본 색, 비정상/알람 의미색, 일관된 심볼 의미, 화면 계층화를 지원한다.
- 21 CFR Part 11 support: Runtime 전자기록, 감사추적, 전자서명, 권한, 재인증, 기록 export와 검증 증거를 제공한다.
- ALCOA+ data integrity: Attributable, Legible, Contemporaneous, Original, Accurate 원칙과 Complete, Consistent, Enduring, Available 요구를 audit/e-record/historian 설계에 반영한다.
- EU GMP Annex 11 support: computerized system validation, access control, audit trail, data integrity, backup/recovery, change control evidence를 제품 기능과 문서 템플릿으로 지원한다.

## Product Design Rules

- PLC write, alarm ack, Runtime bundle approval, critical runtime setting change는 role permission, confirmation, electronic signature, reason/comment, audit event를 통과해야 한다.
- Runtime record는 append-only audit trail, sequence number, UTC timestamp, workstation/user/role, previous/new value, record hash/hash chain을 가져야 한다.
- Studio에서 보이는 버튼은 실제 동작, disabled reason, planned 상태 중 하나로 명확히 분류한다.
- HMI authoring은 registered tag와 direct PLC address binding을 모두 지원하되, 직접 주소도 runtime scan/quality/stale/audit/history에서 등록 태그와 같은 정책을 적용한다.
- 내장 심볼은 벡터 우선으로 유지하고, PNG/JPG/BMP 외부 리소스는 품질 경고와 SVG 권장을 표시한다.

## Current Implementation Notes

- ISA-101 style symbol metadata and library filter are available as high-performance HMI authoring aids.
- Direct address bindings are represented by `BindingRef` and promoted to internal runtime scan tags.
- JavaScript object scripts can use both `tags.read/write()` and `plc.read/write()`; write paths must preserve existing signature/audit policy.
- Compliance claims remain "validated use support" until site-specific URS/FRS/IQ/OQ/PQ, SOPs, training, and predicate rule assessment are completed by the customer quality system.
