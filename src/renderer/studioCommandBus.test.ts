import { describe, expect, it } from 'vitest';
import { studioCommands } from '../shared/commands';
import { isStudioCommandId } from './studioCommandBus';

describe('studio command registry', () => {
  it('maps every enabled command palette item to an executable command id', () => {
    const missing = studioCommands.filter((command) => command.status === 'enabled' && !isStudioCommandId(command.id)).map((command) => command.id);
    expect(missing).toEqual([]);
  });

  it('requires non-enabled commands to explain their disabled or planned state', () => {
    const unexplained = studioCommands
      .filter((command) => command.status !== 'enabled')
      .filter((command) => !command.disabledReason?.trim())
      .map((command) => command.id);
    expect(unexplained).toEqual([]);
  });

  it('keeps command enabled compatibility in sync with status', () => {
    const inconsistent = studioCommands
      .filter((command) => command.enabled !== (command.status === 'enabled'))
      .map((command) => command.id);
    expect(inconsistent).toEqual([]);
  });

  it('keeps command labels human-readable', () => {
    const replacementCharacter = String.fromCharCode(0xfffd);
    const mojibake = studioCommands.filter((command) => {
      const text = `${command.label} ${command.description}`;
      return text.includes(replacementCharacter) || /ì|ë|ê|\?{2,}/.test(text);
    });
    expect(mojibake).toEqual([]);
  });
});
