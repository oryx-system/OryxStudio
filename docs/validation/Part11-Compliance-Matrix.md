# 21 CFR Part 11 Compliance Matrix

| Section | Requirement Area | Oryx Control | Evidence |
| --- | --- | --- | --- |
| 11.10 | Closed system controls | Login, roles, audit trail, record hashing | OQ tests, audit export |
| 11.10(e) | Audit trails | Append-only audit chain with sequence/hash and tamper verification API | Unit/integration tests, `audit.verify` evidence |
| 11.50 | Signature manifestation | Printed name, timestamp, meaning, reason | Signature records |
| 11.70 | Signature/record linking | Signature stores record id and record hash | Signature verification tests |
| 11.100 | Unique signatures | Unique user accounts; SOP identity verification required | SOP + user admin records |
| 11.200 | Two components | Username and password re-entry for signatures | OQ test |
| 11.300 | ID/password controls | Salted PBKDF2 for new password changes, legacy hash compatibility, lockout/expiry fields, failed attempt audit | Security tests |

Note: Oryx is Part 11 supportive by configuration and validated use. Customer predicate-rule scope, SOPs, training, and validation execution remain customer quality-system responsibilities.
