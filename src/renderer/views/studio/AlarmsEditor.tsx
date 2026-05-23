import React from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import type { AlarmCondition, AlarmRule, AlarmSeverity } from '../../../shared/types';
import { useStudioStore } from '../../store';
import { createTranslator } from '../../i18n';

export function AlarmsEditor() {
  const project = useStudioStore((state) => state.project);
  const saveAlarms = useStudioStore((state) => state.saveAlarms);
  const t = createTranslator(useStudioStore((state) => state.locale));
  if (!project) return null;
  const activeProject = project;
  const tagNames = activeProject.tags.map((tag) => tag.name);

  function update(id: string, patch: Partial<AlarmRule>) {
    void saveAlarms(activeProject.alarms.map((alarm) => (alarm.id === id ? { ...alarm, ...patch } : alarm)));
  }

  function addAlarm() {
    const tagName = tagNames[0] ?? '';
    void saveAlarms([
      ...activeProject.alarms,
      {
        id: `alarm-${Date.now()}`,
        tagName,
        condition: '>',
        threshold: 80,
        severity: 'warning',
        message: `${tagName || 'TAG'} alarm`,
        enabled: true,
        ackRequired: true
      }
    ]);
  }

  function duplicate(alarm: AlarmRule) {
    void saveAlarms([...activeProject.alarms, { ...alarm, id: `alarm-${Date.now()}`, message: `${alarm.message} Copy` }]);
  }

  function remove(id: string) {
    void saveAlarms(activeProject.alarms.filter((alarm) => alarm.id !== id));
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>{t('alarmRules')}</h2>
        <div className="heading-actions">
          <button onClick={addAlarm}><Plus size={16} />알람 추가</button>
        </div>
      </div>
      <div className="alarm-rule-grid alarm-rule-edit-grid">
        <div className="grid-head">{t('tag')}</div>
        <div className="grid-head">{t('condition')}</div>
        <div className="grid-head">{t('threshold')}</div>
        <div className="grid-head">{t('severity')}</div>
        <div className="grid-head">{t('message')}</div>
        <div className="grid-head">Ack</div>
        <div className="grid-head">{t('enabled')}</div>
        <div className="grid-head">{t('actions')}</div>
        {activeProject.alarms.map((alarm) => (
          <React.Fragment key={alarm.id}>
            <select value={alarm.tagName} onChange={(event) => update(alarm.id, { tagName: event.target.value })}>
              {tagNames.map((tagName) => <option key={tagName} value={tagName}>{tagName}</option>)}
            </select>
            <select value={alarm.condition} onChange={(event) => update(alarm.id, { condition: event.target.value as AlarmCondition })}>
              <option value=">">&gt;</option>
              <option value="<">&lt;</option>
              <option value="=">=</option>
              <option value="!=">!=</option>
            </select>
            <input type="number" value={alarm.threshold} onChange={(event) => update(alarm.id, { threshold: Number(event.target.value) })} />
            <select className={`severity ${alarm.severity}`} value={alarm.severity} onChange={(event) => update(alarm.id, { severity: event.target.value as AlarmSeverity })}>
              <option value="info">info</option>
              <option value="warning">warning</option>
              <option value="critical">critical</option>
            </select>
            <input value={alarm.message} onChange={(event) => update(alarm.id, { message: event.target.value })} />
            <div className="rw-cell"><input type="checkbox" checked={alarm.ackRequired} onChange={(event) => update(alarm.id, { ackRequired: event.target.checked })} /></div>
            <div className="rw-cell"><input type="checkbox" checked={alarm.enabled} onChange={(event) => update(alarm.id, { enabled: event.target.checked })} /></div>
            <div className="row-actions">
              <button onClick={() => duplicate(alarm)} title="Duplicate"><Copy size={15} /></button>
              <button onClick={() => remove(alarm.id)} title="Delete"><Trash2 size={15} /></button>
            </div>
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}
