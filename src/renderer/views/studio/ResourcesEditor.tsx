import { FileImage, FolderOpen, Plus, Trash2 } from 'lucide-react';
import type { ResourceType, StudioProject, StudioResource } from '../../../shared/types';
import { useStudioStore } from '../../store';

const resourceTypes: ResourceType[] = ['image', 'svg', 'font', 'sound', 'script', 'report', 'recipe', 'template', 'symbol'];
const imageTypes = new Set<ResourceType>(['image', 'svg']);

export function ResourcesEditor() {
  const project = useStudioStore((state) => state.project);
  const saveResources = useStudioStore((state) => state.saveResources);
  const importResourceFile = useStudioStore((state) => state.importResourceFile);
  if (!project) return null;
  const activeProject = project;

  function save(next: StudioResource[]) {
    void saveResources(next);
  }

  function addResource() {
    const now = Date.now();
    save([
      ...activeProject.studioResources,
      {
        id: `resource-${now}`,
        name: `리소스 ${activeProject.studioResources.length + 1}`,
        type: 'image',
        path: 'resources/sample.png',
        mimeType: 'image/png',
        updatedAt: now
      }
    ]);
  }

  function update(id: string, patch: Partial<StudioResource>) {
    save(activeProject.studioResources.map((resource) => (resource.id === id ? { ...resource, ...patch, updatedAt: Date.now() } : resource)));
  }

  function remove(id: string) {
    save(activeProject.studioResources.filter((resource) => resource.id !== id));
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <FileImage size={18} />
        <h2>리소스 관리자</h2>
        <div className="heading-actions">
          <button onClick={() => void importResourceFile()}><FolderOpen size={16} />이미지 파일 가져오기</button>
          <button onClick={addResource}><Plus size={16} />메타데이터 추가</button>
        </div>
      </div>
      <div className="resource-grid resource-grid-rich">
        <div className="grid-head">미리보기</div>
        <div className="grid-head">이름</div>
        <div className="grid-head">유형</div>
        <div className="grid-head">경로</div>
        <div className="grid-head">사용 위치</div>
        <div className="grid-head">동작</div>
        {activeProject.studioResources.map((resource) => (
          <ResourceRow key={resource.id} resource={resource} project={activeProject} update={update} remove={remove} />
        ))}
        {activeProject.studioResources.length === 0 && (
          <div className="planned-empty">
            등록된 리소스가 없습니다. PNG, JPG, BMP, SVG 파일을 가져온 뒤 이미지 오브젝트의 바인딩 탭에서 선택할 수 있습니다.
          </div>
        )}
      </div>
    </section>
  );
}

function ResourceRow({
  resource,
  project,
  update,
  remove
}: {
  resource: StudioResource;
  project: StudioProject;
  update: (id: string, patch: Partial<StudioResource>) => void;
  remove: (id: string) => void;
}) {
  const uses = project.screens.flatMap((screen) =>
    screen.elements
      .filter((element) =>
        element.kind === 'image' &&
        (element.resourceId === resource.id || element.resourcePath === resource.path || element.label.includes(resource.name))
      )
      .map((element) => `${screen.name}/${element.label}`)
  );

  return (
    <>
      <div className="resource-thumb">
        {imageTypes.has(resource.type) && resource.dataUrl ? <img src={resource.dataUrl} alt={resource.name} /> : <span>{resource.type}</span>}
      </div>
      <input value={resource.name} onChange={(event) => update(resource.id, { name: event.target.value })} />
      <select value={resource.type} onChange={(event) => update(resource.id, { type: event.target.value as ResourceType })}>
        {resourceTypes.map((type) => <option key={type} value={type}>{type}</option>)}
      </select>
      <input value={resource.path} onChange={(event) => update(resource.id, { path: event.target.value })} />
      <span className="resource-uses" title={uses.join(', ')}>{uses.length ? uses.join(', ') : '미사용'}</span>
      <div className="row-actions">
        <button onClick={() => remove(resource.id)} title="삭제"><Trash2 size={15} /></button>
      </div>
    </>
  );
}
