# Risk Assessment

| Risk | Impact | Control |
| --- | --- | --- |
| Unauthorized PLC write | Product/process impact | Role permission, password re-authentication, audit record |
| Audit trail tampering | Record integrity impact | Hash chain, append-only writes, export review |
| Shared accounts | Signature repudiation | Unique user policy and SOP |
| Clock/timezone ambiguity | Record sequencing impact | UTC timestamp and timezone storage |
