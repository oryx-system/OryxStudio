# M2I Reference Feature Map

This document maps familiar TOP Design Studio workflows to Oryx Studio feature names. It is a reference map only; Oryx must not copy M2I branding, UI artwork, or proprietary wording.

| M2I-style workflow | Oryx feature | Status |
| --- | --- | --- |
| Ribbon/menu based project commands | Oryx ribbon groups: Project, Edit, Arrange, Tools, Operation | Implemented |
| Project management dock | Project Explorer | Implemented |
| Object palette | Searchable Object Library | Implemented |
| Common object properties | Inspector tabs: Basic, Binding, Conditions, Effects, Actions, Security, Style | Implemented |
| Condition/Effect/Action page | Element rule engine with condition/effect/action lists | Implemented |
| Multiple conditions with AND/OR | Rule logic and condition list | Implemented |
| Bit/word/string/event/always condition | Oryx condition evaluator | Implemented |
| Visibility, blink, color, move, resize, rotate effects | Oryx effect resolver | Implemented |
| Bit/word/string/tag write actions | Oryx action intents | Implemented |
| Touch actions for switches/buttons | Event condition + action list | Implemented |
| Address entry validation | Tag editor address validation | Implemented |
| Recent address list | Tag editor recent address helper | Implemented |
| Object/address search | Output dock search result surface | Implemented foundation |
| Undo/redo, copy/paste, duplicate, delete | Screen editor shortcuts and toolbar | Implemented foundation |
| Align, bring front/back, lock | Screen editor toolbar commands | Implemented foundation |
| Symbol manager groups | Oryx tag/symbol grouping | Planned |
| Screen/window/frame/master screen types | Oryx screen model extensions | Planned |
| User library and reusable symbols | Oryx symbol library | Planned |
| Script editor | Script hook action | Planned |
| Reports, IoT, external database, camera, sound, VNC/FTP | Runtime peripheral modules | Out of scope for v1 |

## V1 Notes

- The first implementation focuses on a reusable object feature engine, not full parity.
- Part 11 tag write and electronic signature policy remains active when runtime actions write writable tags.
- Advanced PLC/device-specific address helpers will be added per driver preset.
