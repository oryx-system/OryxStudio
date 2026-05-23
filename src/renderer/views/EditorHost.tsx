import React from 'react';
import { X } from 'lucide-react';
import { useStudioStore } from '../store';
import { ConnectionsEditor } from './studio/ConnectionsEditor';
import { TagsEditor } from './studio/TagsEditor';
import { ScreenEditor } from './studio/ScreenEditor';
import { AlarmsEditor } from './studio/AlarmsEditor';
import { TrendsEditor } from './studio/TrendsEditor';
import { PreviewView } from './studio/PreviewView';
import { ScreenManager } from './studio/ScreenManager';
import { SymbolLibrary } from './studio/SymbolLibrary';
import { TagBrowser } from './studio/TagBrowser';
import { CommandPalette } from './studio/CommandPalette';
import { ValidationCenter } from './studio/ValidationCenter';
import { RecipesEditor } from './studio/RecipesEditor';
import { ResourcesEditor } from './studio/ResourcesEditor';
import { SecurityEditor } from './studio/SecurityEditor';
import { ScriptsEditor } from './studio/ScriptsEditor';
import { CrossReferenceView } from './studio/CrossReferenceView';
import { createTranslator } from '../i18n';

export function EditorHost() {
  const { project, tabs, activeTabId, openTab, closeTab } = useStudioStore();
  const t = createTranslator(useStudioStore((state) => state.locale));
  const firstScreen = project?.screens[0];
  const fallbackTab = firstScreen ? { id: `screen-${firstScreen.id}`, title: firstScreen.name, kind: 'screen' as const, resourceId: firstScreen.id } : undefined;
  const active = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0] ?? fallbackTab;

  React.useEffect(() => {
    if (tabs.length === 0 && fallbackTab) openTab(fallbackTab);
  }, [fallbackTab, openTab, tabs.length]);

  return (
    <main className="editor-host">
      <div className="tab-strip">
        {tabs.map((tab) => (
          <button key={tab.id} className={tab.id === active?.id ? 'tab active' : 'tab'} onClick={() => openTab(tab)}>
            <span>{tab.title}</span>
            <X size={13} onClick={(event) => { event.stopPropagation(); closeTab(tab.id); }} />
          </button>
        ))}
      </div>
      <div className="editor-surface">
        {!active && <div className="empty-state">{t('noEditor')}</div>}
        {active?.kind === 'connections' && <ConnectionsEditor />}
        {active?.kind === 'tags' && <TagsEditor />}
        {active?.kind === 'tagBrowser' && <TagBrowser />}
        {active?.kind === 'screen' && <ScreenEditor screenId={active.resourceId!} />}
        {active?.kind === 'screenManager' && <ScreenManager />}
        {active?.kind === 'alarms' && <AlarmsEditor />}
        {active?.kind === 'trends' && <TrendsEditor />}
        {active?.kind === 'symbolLibrary' && <SymbolLibrary />}
        {active?.kind === 'commandPalette' && <CommandPalette />}
        {active?.kind === 'validationCenter' && <ValidationCenter />}
        {active?.kind === 'preview' && <PreviewView />}
        {active?.kind === 'recipes' && <RecipesEditor />}
        {active?.kind === 'resources' && <ResourcesEditor />}
        {active?.kind === 'security' && <SecurityEditor />}
        {active?.kind === 'scripts' && <ScriptsEditor />}
        {active?.kind === 'crossReference' && <CrossReferenceView />}
      </div>
    </main>
  );
}
