import React from 'react';
import { Copy, FolderPlus, Plus, Search, Trash2 } from 'lucide-react';
import type { DriverConnection, StudioProject, StudioTag, TagDataFormat, TagGroup, TagType } from '../../../shared/types';
import { defaultDataFormat, validateAddress } from '../../../shared/address';
import { useStudioStore } from '../../store';
import { createTranslator } from '../../i18n';

const DATA_FORMATS: Array<{ value: TagDataFormat; label: string; type: TagType }> = [
  { value: 'bool', label: 'BOOL', type: 'boolean' },
  { value: 'uint16', label: 'WORD / UINT16', type: 'number' },
  { value: 'int16', label: 'INT16', type: 'number' },
  { value: 'uint32', label: 'DWORD / UINT32', type: 'number' },
  { value: 'int32', label: 'DINT / INT32', type: 'number' },
  { value: 'real32', label: 'REAL / FLOAT32', type: 'number' },
  { value: 'string', label: 'STRING', type: 'string' }
];

export function TagsEditor() {
  const project = useStudioStore((state) => state.project);
  const saveTags = useStudioStore((state) => state.saveTags);
  const saveConnections = useStudioStore((state) => state.saveConnections);
  const updateLocalProject = useStudioStore((state) => state.updateLocalProject);
  const t = createTranslator(useStudioStore((state) => state.locale));
  const [query, setQuery] = React.useState('');
  const [selectedGroupId, setSelectedGroupId] = React.useState<string>('all');
  const [recentAddresses, setRecentAddresses] = React.useState<string[]>([]);
  const [csvOpen, setCsvOpen] = React.useState(false);
  const [csvText, setCsvText] = React.useState('');
  if (!project) return null;
  const activeProject = project;
  const groups = activeProject.tagGroups.length
    ? activeProject.tagGroups
    : [{ id: 'group-plc1', name: 'PLC1', description: 'Default PLC group' }];
  const selectedGroupIds = selectedGroupId === 'all' ? undefined : collectGroupIds(groups, selectedGroupId);
  const filteredTags = activeProject.tags.filter((tag) => {
    const matchesGroup = !selectedGroupIds || selectedGroupIds.has(tag.groupId ?? '');
    const matchesQuery = `${tag.name} ${tag.address} ${tag.type} ${tag.dataFormat ?? ''} ${tag.groupId ?? ''}`.toLowerCase().includes(query.toLowerCase());
    return matchesGroup && matchesQuery;
  });

  function update(id: string, patch: Partial<StudioTag>) {
    if (patch.address) setRecentAddresses((current) => [patch.address!, ...current.filter((item) => item !== patch.address)].slice(0, 8));
    void saveTags(activeProject.tags.map((tag) => (tag.id === id ? { ...tag, ...patch, updatedAt: Date.now() } : tag)));
  }

  function addTag() {
    const id = `tag-${Date.now()}`;
    const groupId = selectedGroupId === 'all' ? groups[0]?.id : selectedGroupId;
    const connection = activeProject.connections[0];
    const address = addressSuggestions({ type: 'number', dataFormat: 'uint16', connection })[0] ?? 'D00000';
    void saveTags([
      ...activeProject.tags,
      {
        id,
        name: `TAG_${activeProject.tags.length + 1}`,
        type: 'number',
        dataFormat: 'uint16',
        wordOrder: 'low-high',
        connectionId: connection?.id ?? 'conn-sim',
        address,
        groupId,
        scanCycleMs: 750,
        readable: true,
        writable: true,
        initialValue: 0,
        value: 0,
        quality: 'good',
        diagnostic: '',
        unit: '',
        min: 0,
        max: 100,
        simulator: 'manual',
        updatedAt: Date.now()
      }
    ]);
  }

  async function addGroup() {
    const name = window.prompt(t('groupNamePrompt'), selectedGroupId === 'all' ? 'PLC1/NEW_GROUP' : `${groups.find((group) => group.id === selectedGroupId)?.name ?? 'PLC1'}/NEW_GROUP`);
    if (!name?.trim()) return;
    const parentId = selectedGroupId === 'all' ? undefined : selectedGroupId;
    const nextGroup: TagGroup = { id: `group-${Date.now()}`, name: name.trim(), parentId };
    const nextProject = await window.oryx.tags.saveGroups([...groups, nextGroup]);
    updateLocalProject(nextProject);
    setSelectedGroupId(nextGroup.id);
  }

  async function addXgkSampleTags() {
    const xgtConnection = activeProject.connections.find((connection) => connection.type === 'xgt-tcp') ?? {
      id: 'conn-ls-xgk-xgt',
      name: 'LS XGK XGT Server',
      type: 'xgt-tcp' as const,
      enabled: true,
      scanCycleMs: 500,
      preset: 'ls-xgk-xgt-tcp' as const,
      settings: { host: '192.168.0.210', port: 2004, timeoutMs: 1500 }
    };
    const xgtGroup = groups.find((group) => group.name === 'PLC1/XGT_TEST') ?? { id: 'group-xgt', name: 'PLC1/XGT_TEST', parentId: groups[0]?.id };
    if (!groups.some((group) => group.id === xgtGroup.id)) {
      updateLocalProject(await window.oryx.tags.saveGroups([...groups, xgtGroup]));
    }
    const nextConnections = activeProject.connections.some((connection) => connection.id === xgtConnection.id)
      ? activeProject.connections.map((connection) => (connection.id === xgtConnection.id ? { ...connection, enabled: true } : connection))
      : [...activeProject.connections, xgtConnection];
    const samples: StudioTag[] = [
      createSampleTag('tag-live-d200', 'PLC_D200_WORD', 'D200', 'uint16', xgtConnection.id, xgtGroup.id),
      createSampleTag('tag-live-d202-real', 'PLC_D202_REAL', 'D202', 'real32', xgtConnection.id, xgtGroup.id)
    ];
    const mergedTags = [
      ...activeProject.tags.filter((tag) => !samples.some((sample) => sample.id === tag.id || sample.name === tag.name)),
      ...samples
    ];
    await saveConnections(nextConnections);
    await saveTags(mergedTags);
    setSelectedGroupId(xgtGroup.id);
    setRecentAddresses((current) => ['D202', 'D200', ...current.filter((item) => item !== 'D202' && item !== 'D200')].slice(0, 8));
  }

  function duplicate(tag: StudioTag) {
    void saveTags([...activeProject.tags, { ...tag, id: `tag-${Date.now()}`, name: `${tag.name}_COPY`, updatedAt: Date.now() }]);
  }

  function remove(id: string) {
    void saveTags(activeProject.tags.filter((tag) => tag.id !== id));
  }

  async function exportCsv() {
    const csv = await window.oryx.tags.exportCsv();
    setCsvText(csv);
    setCsvOpen(true);
    if (navigator.clipboard) await navigator.clipboard.writeText(csv).catch(() => undefined);
  }

  async function importCsv() {
    if (!csvText.trim()) return;
    updateLocalProject(await window.oryx.tags.importCsv(csvText));
    setCsvOpen(false);
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>{t('tagTable')}</h2>
        <div className="heading-actions">
          <label className="tag-search">
            <Search size={14} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`${t('name')} / ${t('address')}`} />
          </label>
          <button type="button" onClick={addTag}><Plus size={16} />{t('addTag')}</button>
          <button type="button" onClick={() => void addXgkSampleTags()}>{t('sampleTags')}</button>
          <button type="button" onClick={exportCsv}>{t('exportCsv')}</button>
          <button type="button" onClick={() => setCsvOpen((value) => !value)}>{t('importCsv')}</button>
        </div>
      </div>
      {csvOpen && (
        <div className="csv-panel">
          <textarea value={csvText} onChange={(event) => setCsvText(event.target.value)} placeholder="name,type,address,connectionId,writable,dataFormat,wordOrder,groupId" />
          <div>
            <button type="button" onClick={() => setCsvOpen(false)}>{t('close')}</button>
            <button type="button" onClick={() => void importCsv()}>{t('applyCsv')}</button>
          </div>
        </div>
      )}
      <div className="tag-editor-layout">
        <aside className="tag-group-tree">
          <div className="panel-title">
            <span>{t('tagGroups')}</span>
            <button type="button" onClick={() => void addGroup()} title={t('addGroup')}><FolderPlus size={14} /></button>
          </div>
          <button type="button" className={selectedGroupId === 'all' ? 'active' : ''} onClick={() => setSelectedGroupId('all')}>
            <span>{t('allTags')}</span>
            <em>{activeProject.tags.length}</em>
          </button>
          {renderGroupTree(groups, undefined, selectedGroupId, setSelectedGroupId, activeProject.tags)}
        </aside>
        <div className="tag-editor-main">
          <div className="address-helper">
            <strong>{t('addressHelper')}</strong>
            <span>XGK/XGT 예: D00000, D200, D202, P0000. REAL은 데이터 타입을 REAL/FLOAT32로 선택하면 지정 주소부터 두 워드를 읽습니다.</span>
            {recentAddresses.length > 0 && <em>Recent: {recentAddresses.join(', ')}</em>}
          </div>
          <div className="tag-editor-grid">
            <div className="grid-head">{t('name')}</div>
            <div className="grid-head">{t('tagGroups')}</div>
            <div className="grid-head">{t('type')}</div>
            <div className="grid-head">{t('dataType')}</div>
            <div className="grid-head">{t('connectionName')}</div>
            <div className="grid-head">{t('address')}</div>
            <div className="grid-head">{t('wordOrder')}</div>
            <div className="grid-head">{t('scan')}</div>
            <div className="grid-head">{t('readableWritable')}</div>
            <div className="grid-head">{t('initial')}</div>
            <div className="grid-head">{t('actions')}</div>
            {filteredTags.map((tag) => (
              <Row
                key={tag.id}
                tag={tag}
                groups={groups}
                project={activeProject}
                labels={{
                  none: t('none'),
                  typeNumber: t('typeNumber'),
                  typeBoolean: t('typeBoolean'),
                  typeString: t('typeString'),
                  addressSelect: t('addressSelect'),
                  duplicate: t('duplicate'),
                  delete: t('delete'),
                  lowHigh: t('lowHigh'),
                  highLow: t('highLow')
                }}
                update={update}
                duplicate={duplicate}
                remove={remove}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Row({
  tag,
  groups,
  project,
  labels,
  update,
  duplicate,
  remove
}: {
  tag: StudioTag;
  groups: TagGroup[];
  project: StudioProject;
  labels: {
    none: string;
    typeNumber: string;
    typeBoolean: string;
    typeString: string;
    addressSelect: string;
    duplicate: string;
    delete: string;
    lowHigh: string;
    highLow: string;
  };
  update: (id: string, patch: Partial<StudioTag>) => void;
  duplicate: (tag: StudioTag) => void;
  remove: (id: string) => void;
}) {
  const dataFormat = tag.dataFormat ?? defaultDataFormat(tag.type);
  const connection = project.connections.find((item) => item.id === tag.connectionId);
  const suggestions = addressSuggestions({ type: tag.type, dataFormat, connection });
  return (
    <>
      <input value={tag.name} onChange={(event) => update(tag.id, { name: event.target.value })} />
      <select value={tag.groupId ?? ''} onChange={(event) => update(tag.id, { groupId: event.target.value || undefined })}>
        <option value="">{labels.none}</option>
        {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
      </select>
      <select
        value={tag.type}
        onChange={(event) => {
          const nextType = event.target.value as TagType;
          const nextDataFormat = defaultDataFormat(nextType);
          update(tag.id, {
            type: nextType,
            dataFormat: nextDataFormat,
            address: addressSuggestions({ type: nextType, dataFormat: nextDataFormat, connection })[0] ?? tag.address,
            value: nextType === 'string' ? '' : 0,
            initialValue: nextType === 'string' ? '' : 0
          });
        }}
      >
        <option value="number">{labels.typeNumber}</option>
        <option value="boolean">{labels.typeBoolean}</option>
        <option value="string">{labels.typeString}</option>
      </select>
      <select value={dataFormat} onChange={(event) => {
        const nextFormat = event.target.value as TagDataFormat;
        update(tag.id, { dataFormat: nextFormat, address: addressSuggestions({ type: tag.type, dataFormat: nextFormat, connection })[0] ?? tag.address });
      }}>
        {DATA_FORMATS.filter((format) => format.type === tag.type).map((format) => <option key={format.value} value={format.value}>{format.label}</option>)}
      </select>
      <select value={tag.connectionId} onChange={(event) => update(tag.id, { connectionId: event.target.value })}>
        {project.connections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <div className="address-cell">
        <input className={isAddressValid(tag, project) ? 'address-valid' : 'address-invalid'} value={tag.address} onChange={(event) => update(tag.id, { address: event.target.value })} />
        <select value="" onChange={(event) => event.target.value && update(tag.id, { address: event.target.value })}>
          <option value="">{labels.addressSelect}</option>
          {suggestions.map((address) => <option key={address} value={address}>{address}</option>)}
        </select>
      </div>
      <select value={tag.wordOrder ?? 'low-high'} onChange={(event) => update(tag.id, { wordOrder: event.target.value as StudioTag['wordOrder'] })} disabled={!['real32', 'uint32', 'int32'].includes(dataFormat)}>
        <option value="low-high">{labels.lowHigh}</option>
        <option value="high-low">{labels.highLow}</option>
      </select>
      <input type="number" value={tag.scanCycleMs} onChange={(event) => update(tag.id, { scanCycleMs: Number(event.target.value) })} />
      <div className="rw-cell">
        <input type="checkbox" checked={tag.readable} onChange={(event) => update(tag.id, { readable: event.target.checked })} />
        <input type="checkbox" checked={tag.writable} onChange={(event) => update(tag.id, { writable: event.target.checked })} />
      </div>
      <input value={String(tag.initialValue)} onChange={(event) => update(tag.id, parseInitialValue(tag, event.target.value))} />
      <div className="row-actions">
        <button type="button" onClick={() => duplicate(tag)} title={labels.duplicate}><Copy size={15} /></button>
        <button type="button" onClick={() => remove(tag.id)} title={labels.delete}><Trash2 size={15} /></button>
      </div>
    </>
  );
}

function renderGroupTree(
  groups: TagGroup[],
  parentId: string | undefined,
  selectedGroupId: string,
  setSelectedGroupId: (id: string) => void,
  tags: StudioTag[],
  depth = 0
): React.ReactNode {
  return groups
    .filter((group) => group.parentId === parentId)
    .map((group) => (
      <React.Fragment key={group.id}>
        <button
          type="button"
          className={selectedGroupId === group.id ? 'active' : ''}
          style={{ paddingLeft: 10 + depth * 14 }}
          onClick={() => setSelectedGroupId(group.id)}
          title={group.description ?? group.name}
        >
          <span>{group.name}</span>
          <em>{tags.filter((tag) => tag.groupId === group.id).length}</em>
        </button>
        {renderGroupTree(groups, group.id, selectedGroupId, setSelectedGroupId, tags, depth + 1)}
      </React.Fragment>
    ));
}

function collectGroupIds(groups: TagGroup[], rootId: string): Set<string> {
  const ids = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const group of groups) {
      if (group.parentId && ids.has(group.parentId) && !ids.has(group.id)) {
        ids.add(group.id);
        changed = true;
      }
    }
  }
  return ids;
}

function parseInitialValue(tag: StudioTag, raw: string): Partial<StudioTag> {
  const value = tag.type === 'string' ? raw : Number(raw);
  return { initialValue: value, value };
}

function createSampleTag(id: string, name: string, address: string, dataFormat: TagDataFormat, connectionId: string, groupId?: string): StudioTag {
  return {
    id,
    name,
    type: dataFormat === 'bool' ? 'boolean' : 'number',
    dataFormat,
    wordOrder: 'low-high',
    connectionId,
    address,
    groupId,
    scanCycleMs: 500,
    readable: true,
    writable: false,
    initialValue: 0,
    value: 0,
    quality: 'stale',
    diagnostic: '',
    unit: '',
    min: -1000000,
    max: 1000000,
    simulator: 'manual',
    updatedAt: Date.now()
  };
}

function isAddressValid(tag: StudioTag, project: StudioProject): boolean {
  const connection = project.connections.find((item) => item.id === tag.connectionId);
  return validateAddress(tag.address, connection?.preset, tag.type, tag.dataFormat).valid;
}

function addressSuggestions({ type, dataFormat, connection }: { type: TagType; dataFormat?: TagDataFormat; connection?: DriverConnection }): string[] {
  const format = dataFormat ?? defaultDataFormat(type);
  const isXgt = connection?.type === 'xgt-tcp' || connection?.preset === 'ls-xgk-xgt-tcp';
  const isModbus = connection?.type === 'modbus-tcp' || connection?.type === 'modbus-rtu' || connection?.preset?.includes('modbus');

  if (isXgt) {
    if (type === 'boolean' || format === 'bool') return ['P0000', 'P0001', 'M0000', 'M0001'];
    if (format === 'real32') return ['D202', 'D204', 'D206', 'D00000'];
    if (format === 'uint32' || format === 'int32') return ['D200', 'D202', 'D00000', 'D00100'];
    if (type === 'string') return ['D300', 'D00300', 'D400'];
    return ['D00000', 'D100', 'D200', 'D202'];
  }

  if (isModbus) {
    if (type === 'boolean' || format === 'bool') return ['00001', 'C 0', 'DI 0'];
    return ['40001', 'HR 0', 'HR 100', 'IR 0'];
  }

  if (type === 'boolean') return ['P0000', 'M0000', '00001'];
  if (format === 'real32') return ['D202', 'D204', 'HR 0'];
  return ['D00000', 'D200', 'HR 0'];
}
