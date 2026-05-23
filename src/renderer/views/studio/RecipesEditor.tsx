import React from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import type { RecipeDefinition } from '../../../shared/types';
import { useStudioStore } from '../../store';

export function RecipesEditor() {
  const project = useStudioStore((state) => state.project);
  const saveRecipes = useStudioStore((state) => state.saveRecipes);
  if (!project) return null;
  const activeProject = project;
  const tagNames = activeProject.tags.map((tag) => tag.name);

  function save(next: RecipeDefinition[]) {
    void saveRecipes(next);
  }

  function addRecipe() {
    save([
      ...activeProject.recipes,
      {
        id: `recipe-${Date.now()}`,
        name: `Recipe ${activeProject.recipes.length + 1}`,
        description: '운전 조건 세트',
        tagNames: tagNames.slice(0, 2)
      }
    ]);
  }

  function update(id: string, patch: Partial<RecipeDefinition>) {
    save(activeProject.recipes.map((recipe) => (recipe.id === id ? { ...recipe, ...patch } : recipe)));
  }

  function duplicate(recipe: RecipeDefinition) {
    save([...activeProject.recipes, { ...recipe, id: `recipe-${Date.now()}`, name: `${recipe.name} Copy` }]);
  }

  function remove(id: string) {
    save(activeProject.recipes.filter((recipe) => recipe.id !== id));
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>레시피 편집기</h2>
        <div className="heading-actions">
          <button onClick={addRecipe}><Plus size={16} />레시피 추가</button>
        </div>
      </div>
      <div className="studio-card-list">
        {activeProject.recipes.map((recipe) => (
          <article key={recipe.id} className="studio-card recipe-card">
            <div className="trend-card-head">
              <input value={recipe.name} onChange={(event) => update(recipe.id, { name: event.target.value })} />
              <button onClick={() => remove(recipe.id)} title="삭제"><Trash2 size={15} /></button>
            </div>
            <label className="field-stack">
              <span>설명</span>
              <input value={recipe.description ?? ''} onChange={(event) => update(recipe.id, { description: event.target.value })} />
            </label>
            <div className="tag-checkbox-grid">
              {tagNames.map((tagName) => (
                <label key={tagName} className="check-inline">
                  <input
                    type="checkbox"
                    checked={recipe.tagNames.includes(tagName)}
                    onChange={(event) => {
                      const tagSet = new Set(recipe.tagNames);
                      if (event.target.checked) tagSet.add(tagName);
                      else tagSet.delete(tagName);
                      update(recipe.id, { tagNames: [...tagSet] });
                    }}
                  />
                  {tagName}
                </label>
              ))}
            </div>
            <div className="card-actions">
              <button onClick={() => duplicate(recipe)}><Copy size={15} />복제</button>
              <button disabled title="Runtime recipe download flow is planned">Runtime 적용 준비 중</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
