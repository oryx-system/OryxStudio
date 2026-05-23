# Oryx Studio Commercial Feature Matrix

This matrix maps public reference workflows from Siemens WinCC Unified, AVEVA InTouch, and M2I TOP Design Studio into Oryx Studio features. It is a product planning and verification aid, not a copy of any vendor UI or wording.

| Area | Reference Strength | Oryx Feature | Status |
| --- | --- | --- | --- |
| Integrated project tree | TIA Portal / WinCC Unified project structure | Project Explorer with Screens, Tags, Connections, Symbols, Alarms, Trends, Security, Resources, Validation | Implemented |
| Ribbon authoring shell | TIA-style engineering density | Title bar, menu tabs, ribbon groups, compact icon buttons | Implemented |
| Docked panels | Commercial HMI studio layout | Left explorer/library, center editor, right inspector, bottom output/tag/diagnostics | Implemented |
| Screen editor | WinCC Unified screen editor | Editor tabs, canvas toolbar, 1920x1080 screen canvas, selection, move, resize, rotate, snap grid visual | Implemented |
| Object library | M2I object-first workflow | Searchable compact object library with click placement and canvas drag placement | Implemented |
| Inspector tabs | M2I property workflow | Basic, Binding, Style, Animation, Actions, Security tabs | Implemented |
| Condition/effect/action rules | M2I condition/effect/action model | Row-based condition, effect, timing, action editors | Implemented |
| Tag browser workflow | InTouch drag/tag workflow | Tag Browser editor and binding fields | Partial |
| Symbol library | TIA/InTouch reusable symbols | Symbol definitions, instances, tag prefix overrides | Partial |
| UDT and tag groups | InTouch UDT workflow | Tag groups, UDT metadata, symbol prefix model | Partial |
| Address helper | M2I address entry | LS XGK Modbus address model and validation core | Partial |
| Cross reference | Commercial diagnostics | Bottom Search Results placeholder and validation issues | Partial |
| Multi-screen types | TIA/M2I screen management | Base, popup, frame, master screen metadata | Partial |
| Preview | WinCC simulation workflow | Internal preview with simulated tags | Implemented |
| Runtime compliance | Regulated runtime needs | Part 11 records, signatures, audit, validation templates | Partial |
| Deployment | Studio to Runtime packaging | Runtime bundle API and package command | Partial |

## Next Closure Targets

1. Make Tag Browser drag-to-canvas create suggested objects and bindings.
2. Make object library placement support drag preview, not only click placement.
3. Persist dock panel sizes and collapsed state.
4. Add cross reference search results for every tag and object binding.
5. Expand symbol wizard for UDT/tag prefix mapping.
