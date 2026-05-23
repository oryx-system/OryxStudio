# Concept Fidelity Checklist

Visual target: the supplied Oryx Studio concept image with a dark commercial HMI editor, ribbon toolbar, dense project/object panels, central pump station canvas, animation inspector, output grid, and status bar.

## Shell

- [x] Separate title bar, menu tab row, and ribbon toolbar.
- [x] Menu structure: Project, Edit, View, Insert, Align, Object, Preview, Validate, Transfer, Tools, Help.
- [x] Ribbon buttons use icons plus short labels with compact group dividers.
- [x] User/language/window controls are visible in the title bar.

## Left Dock

- [x] Project Explorer is the upper left dock.
- [x] Object Library is the lower left dock.
- [x] Tree includes screens, tags, connections, symbols, templates, alarms, trends, recipes, scripts, security, resources, validation.
- [x] Library is dense and searchable rather than large cards.

## Center Editor

- [x] Editor tab strip and screen tab strip are both visible.
- [x] Canvas toolbar includes selection, undo/redo, copy, delete, align, order, group, lock, grid/ruler, save, zoom.
- [x] Main sample screen uses a 1920x1080 coordinate space.
- [x] Pump station sample includes tank, pump, pipe, valve, process values, navigation, status, and selection handles.
- [x] Drag-resize handles support direct 8-direction resizing.
- [x] Object drag placement from library is supported.

## Right Inspector

- [x] Inspector title shows selected object name and type.
- [x] Tabs include Basic, Binding, Style, Animation, Actions, Security.
- [x] Animation tab is the default visible tab.
- [x] Condition, Effect, Timing, Preview, Apply Target sections are row based.
- [x] Effect rows cover visibility, blink, color, X/Y move, width/height, rotation, slide frame, image change.

## Bottom Dock And Status

- [x] Output, Tag Watch, Diagnostics, Search Results tabs are visible.
- [x] Output grid shows time, source, severity, and message.
- [x] Tag watch and search summaries are visible at the right of the bottom dock.
- [x] Status bar shows ready state, resolution, script usage, validation counts, and runtime health.

## Text Quality

- [x] Ribbon, explorer, library, inspector, canvas chrome, and bottom dock use valid UTF-8 Korean.
- [x] A mojibake scan test exists for common broken Korean encodings.
