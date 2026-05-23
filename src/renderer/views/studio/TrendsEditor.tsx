import { Plus, Trash2 } from 'lucide-react';
import type { TrendGroup } from '../../../shared/types';
import { useStudioStore } from '../../store';
import { createTranslator } from '../../i18n';

export function TrendsEditor() {
  const project = useStudioStore((state) => state.project);
  const saveTrends = useStudioStore((state) => state.saveTrends);
  const t = createTranslator(useStudioStore((state) => state.locale));
  if (!project) return null;
  const activeProject = project;
  const tagNames = activeProject.tags.map((tag) => tag.name);

  function update(id: string, patch: Partial<TrendGroup>) {
    void saveTrends(activeProject.trends.map((trend) => (trend.id === id ? { ...trend, ...patch } : trend)));
  }

  function addTrend() {
    void saveTrends([
      ...activeProject.trends,
      {
        id: `trend-${Date.now()}`,
        name: `Trend ${activeProject.trends.length + 1}`,
        tagNames: tagNames.slice(0, 3),
        windowMinutes: 10
      }
    ]);
  }

  function remove(id: string) {
    void saveTrends(activeProject.trends.filter((trend) => trend.id !== id));
  }

  function toggleTag(trend: TrendGroup, tagName: string) {
    const nextTags = trend.tagNames.includes(tagName) ? trend.tagNames.filter((item) => item !== tagName) : [...trend.tagNames, tagName];
    update(trend.id, { tagNames: nextTags });
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>{t('trendGroups')}</h2>
        <div className="heading-actions">
          <button onClick={addTrend}><Plus size={16} />트렌드 추가</button>
        </div>
      </div>
      <div className="trend-group-list trend-editor-list">
        {activeProject.trends.map((trend) => (
          <div key={trend.id} className="trend-group-card">
            <div className="trend-card-head">
              <input value={trend.name} onChange={(event) => update(trend.id, { name: event.target.value })} />
              <button onClick={() => remove(trend.id)} title="Delete"><Trash2 size={15} /></button>
            </div>
            <label>
              {t('minuteWindow')}
              <input type="number" min={1} max={1440} value={trend.windowMinutes} onChange={(event) => update(trend.id, { windowMinutes: Number(event.target.value) })} />
            </label>
            <div className="tag-checkbox-grid">
              {tagNames.map((tagName) => (
                <label key={tagName} className="check-inline">
                  <input type="checkbox" checked={trend.tagNames.includes(tagName)} onChange={() => toggleTag(trend, tagName)} />
                  {tagName}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
