import React from 'react';
import { Search } from 'lucide-react';
import { collectCrossReferences, type CrossReference } from '../../../shared/crossReference';
import { useStudioStore } from '../../store';

export function CrossReferenceView() {
  const project = useStudioStore((state) => state.project);
  const openTab = useStudioStore((state) => state.openTab);
  const setSelectedElement = useStudioStore((state) => state.setSelectedElement);
  const [tagName, setTagName] = React.useState('');
  if (!project) return null;
  const activeProject = project;
  const tags = activeProject.tags.map((tag) => tag.name);
  const references = collectCrossReferences(activeProject, tagName || undefined);

  function openReference(reference: CrossReference) {
    if (!reference.screenId) return;
    const screen = activeProject.screens.find((item) => item.id === reference.screenId);
    if (!screen) return;
    openTab({ id: `screen-${screen.id}`, title: screen.name, kind: 'screen', resourceId: screen.id });
    setSelectedElement(reference.elementId);
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>Cross Reference</h2>
        <label className="tag-search">
          <Search size={14} />
          <select value={tagName} onChange={(event) => setTagName(event.target.value)}>
            <option value="">전체 태그</option>
            {tags.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
      </div>
      <ReferenceTable references={references} onOpen={openReference} />
    </section>
  );
}

export function ReferenceTable({ references, onOpen }: { references: CrossReference[]; onOpen?: (reference: CrossReference) => void }) {
  return (
    <div className="xref-table">
      <div className="xref-head">
        <span>태그</span>
        <span>종류</span>
        <span>위치</span>
        <span>대상</span>
        <span>상세</span>
      </div>
      {references.map((reference) => (
        <button key={reference.id} className="xref-row" onClick={() => onOpen?.(reference)} disabled={!reference.screenId}>
          <strong>{reference.tagName}</strong>
          <span>{reference.type}</span>
          <span>{reference.location}</span>
          <span>{reference.sourceLabel}</span>
          <em>{reference.detail}</em>
        </button>
      ))}
      {references.length === 0 && <div className="planned-empty">선택한 태그를 사용하는 오브젝트, 알람, 트렌드, 레시피가 없습니다.</div>}
    </div>
  );
}
