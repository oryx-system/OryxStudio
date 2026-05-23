import React from 'react';
import { Cable, Plus, PlayCircle, Trash2 } from 'lucide-react';
import type { ConnectionTestResult, DriverConnection, DriverType } from '../../../shared/types';
import { useStudioStore } from '../../store';
import { createTranslator, type TranslationKey } from '../../i18n';

export function ConnectionsEditor() {
  const project = useStudioStore((state) => state.project);
  const saveConnections = useStudioStore((state) => state.saveConnections);
  const t = createTranslator(useStudioStore((state) => state.locale));
  const [testStatus, setTestStatus] = React.useState<Record<string, ConnectionTestResult | 'testing'>>({});
  if (!project) return null;
  const activeProject = project;

  function update(id: string, patch: Partial<DriverConnection>) {
    const next = activeProject.connections.map((connection) =>
      connection.id === id ? normalizeConnection({ ...connection, ...patch }) : connection
    );
    void saveConnections(next);
  }

  function addConnection(type: DriverType = 'simulated') {
    const now = Date.now();
    const defaultName = type === 'simulated'
      ? `${t('simulatedDriver')} ${activeProject.connections.length + 1}`
      : type === 'xgt-tcp'
        ? `${t('xgtServer')} ${activeProject.connections.length + 1}`
        : `Modbus ${activeProject.connections.length + 1}`;
    void saveConnections([
      ...activeProject.connections,
      normalizeConnection({
        id: `conn-${now}`,
        name: defaultName,
        type,
        enabled: true,
        scanCycleMs: 750,
        preset: type === 'xgt-tcp'
          ? 'ls-xgk-xgt-tcp'
          : type === 'modbus-tcp'
            ? 'ls-xgk-modbus-tcp'
            : type === 'modbus-rtu'
              ? 'ls-xgk-modbus-rtu'
              : 'generic-modbus',
        settings: {}
      })
    ]);
  }

  function remove(id: string) {
    void saveConnections(activeProject.connections.filter((connection) => connection.id !== id));
  }

  async function test(id: string) {
    setTestStatus((current) => ({ ...current, [id]: 'testing' }));
    const result = await window.oryx.connections.test(id);
    setTestStatus((current) => ({ ...current, [id]: result }));
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <Cable size={18} />
        <h2>{t('connections')}</h2>
        <div className="heading-actions">
          <button type="button" onClick={() => addConnection('simulated')}><Plus size={16} />{t('addSimConnection')}</button>
          <button type="button" onClick={() => addConnection('xgt-tcp')}><Plus size={16} />{t('addXgtTcpConnection')}</button>
          <button type="button" onClick={() => addConnection('modbus-tcp')}><Plus size={16} />{t('addModbusTcpConnection')}</button>
          <button type="button" onClick={() => addConnection('modbus-rtu')}><Plus size={16} />{t('addModbusRtuConnection')}</button>
        </div>
      </div>
      <div className="connection-grid">
        {activeProject.connections.map((connection) => (
          <div key={connection.id} className="connection-card">
            <div className="connection-card-head">
              <input value={connection.name} onChange={(event) => update(connection.id, { name: event.target.value })} />
              <button type="button" onClick={() => remove(connection.id)} title={t('delete')}><Trash2 size={15} /></button>
            </div>
            <label>
              {t('driverType')}
              <select value={connection.type} onChange={(event) => update(connection.id, { type: event.target.value as DriverType })}>
                <option value="simulated">{t('simulatedDriver')}</option>
                <option value="xgt-tcp">{t('xgtServer')}</option>
                <option value="modbus-tcp">{t('lsXgkModbusTcp')}</option>
                <option value="modbus-rtu">{t('lsXgkModbusRtu')}</option>
                <option value="opc-ua" disabled>{t('opcUaPlanned')}</option>
              </select>
            </label>
            <label>
              {t('preset')}
              <select value={connection.preset ?? 'generic-modbus'} onChange={(event) => update(connection.id, { preset: event.target.value as DriverConnection['preset'] })}>
                <option value="generic-modbus">{t('genericModbus')}</option>
                <option value="ls-xgk-xgt-tcp">{t('xgtServer')}</option>
                <option value="ls-xgk-modbus-tcp">{t('lsXgkModbusTcp')}</option>
                <option value="ls-xgk-modbus-rtu">{t('lsXgkModbusRtu')}</option>
              </select>
            </label>
            <ConnectionSettings connection={connection} t={t} onChange={(settings) => update(connection.id, { settings: { ...connection.settings, ...settings } })} />
            <label>
              {t('scanCycle')}
              <input type="number" value={connection.scanCycleMs} onChange={(event) => update(connection.id, { scanCycleMs: Number(event.target.value) })} />
            </label>
            <label className="check-inline">
              <input type="checkbox" checked={connection.enabled} onChange={(event) => update(connection.id, { enabled: event.target.checked })} />
              {t('enabled')}
            </label>
            <div className={`connection-test ${statusClass(testStatus[connection.id])}`}>
              <button type="button" onClick={() => void test(connection.id)}><PlayCircle size={15} />{t('test')}</button>
              <span title={statusMessage(testStatus[connection.id], t)}>{statusMessage(testStatus[connection.id], t)}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ConnectionSettings({
  connection,
  onChange,
  t
}: {
  connection: DriverConnection;
  onChange: (settings: DriverConnection['settings']) => void;
  t: (key: TranslationKey) => string;
}) {
  if (connection.type === 'xgt-tcp') {
    return (
      <div className="connection-settings-grid">
        <label>{t('host')}<input value={String(connection.settings.host ?? '192.168.0.210')} onChange={(event) => onChange({ host: event.target.value })} /></label>
        <label>{t('port')}<input type="number" value={Number(connection.settings.port ?? 2004)} onChange={(event) => onChange({ port: Number(event.target.value) })} /></label>
        <label>{t('timeout')}<input type="number" value={Number(connection.settings.timeoutMs ?? 1500)} onChange={(event) => onChange({ timeoutMs: Number(event.target.value) })} /></label>
      </div>
    );
  }
  if (connection.type === 'modbus-tcp') {
    return (
      <div className="connection-settings-grid">
        <label>{t('host')}<input value={String(connection.settings.host ?? '127.0.0.1')} onChange={(event) => onChange({ host: event.target.value })} /></label>
        <label>{t('port')}<input type="number" value={Number(connection.settings.port ?? 502)} onChange={(event) => onChange({ port: Number(event.target.value) })} /></label>
        <label>{t('unitId')}<input type="number" value={Number(connection.settings.unitId ?? 1)} onChange={(event) => onChange({ unitId: Number(event.target.value) })} /></label>
        <label>{t('timeout')}<input type="number" value={Number(connection.settings.timeoutMs ?? 1500)} onChange={(event) => onChange({ timeoutMs: Number(event.target.value) })} /></label>
      </div>
    );
  }
  if (connection.type === 'modbus-rtu') {
    return (
      <div className="connection-settings-grid">
        <label>{t('port')}<input value={String(connection.settings.path ?? 'COM1')} onChange={(event) => onChange({ path: event.target.value })} /></label>
        <label>{t('baud')}<input type="number" value={Number(connection.settings.baudRate ?? 9600)} onChange={(event) => onChange({ baudRate: Number(event.target.value) })} /></label>
        <label>{t('parity')}<select value={String(connection.settings.parity ?? 'none')} onChange={(event) => onChange({ parity: event.target.value })}>
          <option value="none">none</option>
          <option value="even">even</option>
          <option value="odd">odd</option>
        </select></label>
        <label>{t('unitId')}<input type="number" value={Number(connection.settings.unitId ?? 1)} onChange={(event) => onChange({ unitId: Number(event.target.value) })} /></label>
      </div>
    );
  }
  return <div className="property-note">{t('simulatedDriverNote')}</div>;
}

function normalizeConnection(connection: DriverConnection): DriverConnection {
  if (connection.type === 'xgt-tcp') {
    return {
      ...connection,
      preset: 'ls-xgk-xgt-tcp',
      settings: { host: '192.168.0.210', port: 2004, timeoutMs: 1500, ...connection.settings }
    };
  }
  if (connection.type === 'modbus-tcp') {
    return {
      ...connection,
      preset: connection.preset === 'ls-xgk-modbus-rtu' || connection.preset === 'ls-xgk-xgt-tcp' ? 'ls-xgk-modbus-tcp' : (connection.preset ?? 'ls-xgk-modbus-tcp'),
      settings: { host: '127.0.0.1', port: 502, unitId: 1, timeoutMs: 1500, ...connection.settings }
    };
  }
  if (connection.type === 'modbus-rtu') {
    return {
      ...connection,
      preset: connection.preset === 'ls-xgk-modbus-tcp' || connection.preset === 'ls-xgk-xgt-tcp' ? 'ls-xgk-modbus-rtu' : (connection.preset ?? 'ls-xgk-modbus-rtu'),
      settings: { path: 'COM1', baudRate: 9600, dataBits: 8, stopBits: 1, parity: 'none', unitId: 1, timeoutMs: 1500, ...connection.settings }
    };
  }
  return { ...connection, preset: connection.preset ?? 'generic-modbus', settings: connection.settings ?? {} };
}

function statusClass(result: ConnectionTestResult | 'testing' | undefined): string {
  if (result === 'testing') return 'testing';
  if (!result) return 'stopped';
  if (result.hardwareStatus === 'skipped') return 'testing';
  return result.status;
}

function statusMessage(result: ConnectionTestResult | 'testing' | undefined, t: (key: TranslationKey) => string): string {
  if (result === 'testing') return t('testing');
  if (!result) return t('notTested');
  const statusKey = result.hardwareStatus === 'passed'
    ? 'connectionTestPassed'
    : result.hardwareStatus === 'skipped'
      ? 'connectionTestSkipped'
      : 'connectionTestFailed';
  return `${t(statusKey)}: ${result.message}`;
}
