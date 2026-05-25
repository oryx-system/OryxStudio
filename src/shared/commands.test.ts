import { describe, expect, it } from 'vitest';
import { commandTooltip, studioCommands } from './commands';

describe('commercial UX command metadata', () => {
  it('classifies every visible command as enabled, disabled, or planned', () => {
    const invalid = studioCommands
      .filter((command) => !['enabled', 'disabled', 'planned'].includes(command.status))
      .map((command) => command.id);

    expect(invalid).toEqual([]);
  });

  it('adds operator-facing reasons for unavailable commands', () => {
    const missing = studioCommands
      .filter((command) => command.status !== 'enabled')
      .filter((command) => !command.disabledReason || !commandTooltip(command.id).includes(command.disabledReason))
      .map((command) => command.id);

    expect(missing).toEqual([]);
  });

  it('keeps Korean command text readable', () => {
    const replacementCharacter = String.fromCharCode(0xfffd);
    const mojibake = studioCommands
      .filter((command) => {
        const text = `${command.label} ${command.description} ${command.disabledReason ?? ''}`;
        return text.includes(replacementCharacter) || /ì|ë|ê|\?{2,}/.test(text);
      })
      .map((command) => command.id);

    expect(mojibake).toEqual([]);
  });

  it('enables concrete flip commands instead of leaving them planned', () => {
    const flipCommands = studioCommands.filter((command) => command.id === 'object.flipHorizontal' || command.id === 'object.flipVertical');
    expect(flipCommands.map((command) => command.status)).toEqual(['enabled', 'enabled']);
  });
});
