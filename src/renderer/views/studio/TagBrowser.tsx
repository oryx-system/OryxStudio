import React from 'react';
import { Search } from 'lucide-react';
import { validateAddress } from '../../../shared/address';
import { ORYX_TAG_MIME } from '../../../shared/editorGeometry';
import { collectCrossReferences, type CrossReference } from '../../../shared/crossReference';
import { useStudioStore } from '../../store';
import { createTranslator } from '../../i18n';
import { ReferenceTable } from './CrossReferenceView';

const ADD_TAG_EVENT = 'oryx:add-tag';

export function TagBrowser() {
  const project = useStudioStore((state) => state.project);
  const openTab = useStudioStore((state) => state.openTab);
  const setSelectedElement = useStudioStore((state) => state.setSelectedElement);
  const t = createTranslator(useStudioStore((state) => state.locale));
  const [query, setQuery] = React.useState('');
  const [selectedGroup, setSelectedGroup] = React.useState<string>();
  const [selectedUdt, setSelectedUdt] = React.useState<string>();
  const [selectedTag, setSelectedTag] = React.useState<string>();
  if (!project) return null;
  const activeProject = project;

  const normalized = query.toLowerCase();
  const tags = activeProject.tags.filter((tag) => {
    const matchesQuery = `${tag.name} ${tag.address} ${tag.groupId ?? ''} ${tag.memberPath ?? ''}`.toLowerCase().includes(normalized);
    const matchesGroup = !selectedGroup || tag.groupId === selectedGroup;
    const matchesUdt = !selectedUdt || tag.udtId === selectedUdt;
    return matchesQuery && matchesGroup && matchesUdt;
  });
  const references = collectCrossReferences(activeProject, selectedTag).slice(0, 80);

  function chooseGroup(groupId?: string) {
    setSelectedGroup(groupId);
    setSelectedUdt(undefined);
  }

  function chooseUdt(udtId?: string) {
    setSelectedUdt(udtId);
    setSelectedGroup(undefined);
  }

  function openReference(reference: CrossReference) {
    if (!reference.screenId) return;
    const screen = activeProject.screens.find((item) => item.id === reference.screenId);
    if (!screen) return;
    openTab({ id: `screen-${screen.id}`, title: screen.name, kind: 'screen', resourceId: screen.id });
    setSelectedElement(reference.elementId);
  }

  function dragTag(event: React.DragEvent<HTMLButtonElement>, tagName: string) {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(ORYX_TAG_MIME, JSON.stringify({ tagName }));
    event.dataTransfer.setData('text/plain', tagName);
  }

  function addTagToActiveScreen(tagName: string) {
    window.dispatchEvent(new CustomEvent(ADD_TAG_EVENT, { detail: { tagName } }));
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>{t('tagBrowser')}</h2>
        <div className="heading-actions">
          <label className="tag-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`${t('name')} / ${t('address')}`} /></label>
          <button onClick={() => openTab({ id: 'crossReference', title: 'Cross Reference', kind: 'crossReference' })}>Cross Reference</button>
        </div>
      </div>
      <div className="tag-browser-layout">
        <aside className="tag-group-tree">
          <div className="panel-title">그룹</div>
          <button className={!selectedGroup && !selectedUdt ? 'active' : ''} onClick={() => { chooseGroup(undefined); setSelectedTag(undefined); }}>
            <strong>전체 태그</strong>
            <span>{activeProject.tags.length}</span>
          </button>
          {activeProject.tagGroups.map((group) => (
            <button key={group.id} className={selectedGroup === group.id ? 'active' : ''} onClick={() => chooseGroup(group.id)}>
              <strong>{group.name}</strong>
              <span>{activeProject.tags.filter((tag) => tag.groupId === group.id).length}</span>
            </button>
          ))}
          <div className="panel-title">UDT</div>
          {activeProject.tagUdts.map((udt) => (
            <button key={udt.id} className={selectedUdt === udt.id ? 'active' : ''} onClick={() => chooseUdt(udt.id)}>
              <strong>{udt.name}</strong>
              <span>{udt.members.length}</span>
            </button>
          ))}
        </aside>
        <div className="tag-browser-table">
          <div className="tag-browser-head">
            <span>{t('name')}</span>
            <span>{t('type')}</span>
            <span>{t('connectionName')}</span>
            <span>{t('address')}</span>
            <span>Quality</span>
            <span>Validation</span>
          </div>
          {tags.map((tag) => {
            const connection = activeProject.connections.find((item) => item.id === tag.connectionId);
            const address = validateAddress(tag.address, connection?.preset, tag.type, tag.dataFormat);
            return (
              <button
                key={tag.id}
                className={selectedTag === tag.name ? 'tag-browser-row active' : 'tag-browser-row'}
                draggable
                onDragStart={(event) => dragTag(event, tag.name)}
                onDoubleClick={() => addTagToActiveScreen(tag.name)}
                onClick={() => setSelectedTag(tag.name)}
              >
                <strong>{tag.name}</strong>
                <span>{tag.dataFormat ?? tag.type}</span>
                <span>{connection?.name ?? tag.connectionId}</span>
                <code>{tag.address}</code>
                <span className={`quality ${tag.quality}`}>{tag.quality}</span>
                <em className={address.valid ? 'ok' : 'bad'}>{address.message}</em>
              </button>
            );
          })}
        </div>
      </div>
      <div className="xref-inline">
        <div className="panel-title">사용 위치 {selectedTag ? `- ${selectedTag}` : ''}</div>
        <ReferenceTable references={references} onOpen={openReference} />
      </div>
    </section>
  );
}
