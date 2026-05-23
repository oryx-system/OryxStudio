import React from 'react';
import { Search } from 'lucide-react';
import { commandStatusLabel, commandTooltip, findCommand, studioCommands } from '../../../shared/commands';
import { useStudioStore } from '../../store';
import { createTranslator } from '../../i18n';
import { isStudioCommandId } from '../../studioCommandBus';
import { useStudioCommandExecutor } from '../../useStudioCommandExecutor';

export function CommandPalette() {
  const t = createTranslator(useStudioStore((state) => state.locale));
  const execute = useStudioCommandExecutor();
  const pushFeedback = useStudioStore((state) => state.pushFeedback);
  const [query, setQuery] = React.useState('');
  const commands = query.trim() ? findCommand(query) : studioCommands;

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>{t('commandPalette')}</h2>
        <label className="tag-search"><Search size={14} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('globalSearch')} /></label>
      </div>
      <div className="command-list">
        {commands.map((command) => (
          <button
            key={command.id}
            className={command.status}
            title={commandTooltip(command.id)}
            aria-disabled={!command.enabled || !isStudioCommandId(command.id)}
            onClick={() => {
              if (command.enabled && isStudioCommandId(command.id)) {
                execute(command.id);
                return;
              }
              pushFeedback({
                severity: command.status === 'planned' ? 'info' : 'warning',
                source: command.category,
                message: command.disabledReason ?? command.description,
                commandId: command.id
              });
            }}
          >
            <div>
              <strong>{command.label}</strong>
              <span>{command.description}</span>
            </div>
            <em>{command.defaultShortcut ?? commandStatusLabel(command.status)}</em>
          </button>
        ))}
      </div>
    </section>
  );
}
