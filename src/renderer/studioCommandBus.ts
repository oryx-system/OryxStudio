export const STUDIO_COMMAND_EVENT = 'oryx:studio-command';

export type StudioCommandId =
  | 'project.new'
  | 'project.open'
  | 'project.save'
  | 'project.saveAs'
  | 'edit.undo'
  | 'edit.redo'
  | 'edit.cut'
  | 'edit.copy'
  | 'edit.paste'
  | 'edit.duplicate'
  | 'edit.copyStyle'
  | 'edit.pasteStyle'
  | 'object.delete'
  | 'object.group'
  | 'object.ungroup'
  | 'object.bringFront'
  | 'object.sendBack'
  | 'object.lock'
  | 'object.unlock'
  | 'object.show'
  | 'object.hide'
  | 'object.sameWidth'
  | 'object.sameHeight'
  | 'object.rotate90'
  | 'object.flipHorizontal'
  | 'object.flipVertical'
  | 'align.left'
  | 'align.centerX'
  | 'align.right'
  | 'align.top'
  | 'align.centerY'
  | 'align.bottom'
  | 'distribute.horizontal'
  | 'distribute.vertical'
  | 'view.fit'
  | 'layout.reset'
  | 'grid.toggle'
  | 'tabs.tags'
  | 'tabs.tagBrowser'
  | 'tabs.connections'
  | 'tabs.screens'
  | 'tabs.symbols'
  | 'tabs.templates'
  | 'tabs.alarms'
  | 'tabs.trends'
  | 'tabs.recipes'
  | 'tabs.resources'
  | 'tabs.security'
  | 'tabs.scripts'
  | 'tabs.validation'
  | 'tabs.commandPalette'
  | 'preview.toggle'
  | 'preview.open'
  | 'validation.run'
  | 'transfer.package'
  | 'transfer.deploy';

export interface StudioCommandDetail {
  id: StudioCommandId;
}

export function dispatchStudioCommand(id: StudioCommandId) {
  window.dispatchEvent(new CustomEvent<StudioCommandDetail>(STUDIO_COMMAND_EVENT, { detail: { id } }));
}

export function isStudioCommandId(id: string): id is StudioCommandId {
  return commandIds.has(id as StudioCommandId);
}

const commandIds = new Set<StudioCommandId>([
  'project.new',
  'project.open',
  'project.save',
  'project.saveAs',
  'edit.undo',
  'edit.redo',
  'edit.cut',
  'edit.copy',
  'edit.paste',
  'edit.duplicate',
  'edit.copyStyle',
  'edit.pasteStyle',
  'object.delete',
  'object.group',
  'object.ungroup',
  'object.bringFront',
  'object.sendBack',
  'object.lock',
  'object.unlock',
  'object.show',
  'object.hide',
  'object.sameWidth',
  'object.sameHeight',
  'object.rotate90',
  'object.flipHorizontal',
  'object.flipVertical',
  'align.left',
  'align.centerX',
  'align.right',
  'align.top',
  'align.centerY',
  'align.bottom',
  'distribute.horizontal',
  'distribute.vertical',
  'view.fit',
  'layout.reset',
  'grid.toggle',
  'tabs.tags',
  'tabs.tagBrowser',
  'tabs.connections',
  'tabs.screens',
  'tabs.symbols',
  'tabs.templates',
  'tabs.alarms',
  'tabs.trends',
  'tabs.recipes',
  'tabs.resources',
  'tabs.security',
  'tabs.scripts',
  'tabs.validation',
  'tabs.commandPalette',
  'preview.toggle',
  'preview.open',
  'validation.run',
  'transfer.package',
  'transfer.deploy'
]);
