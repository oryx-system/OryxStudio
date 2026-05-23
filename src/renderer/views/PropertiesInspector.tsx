import React from 'react';
import { Eye, GripVertical, Play, Plus, Settings2, Trash2 } from 'lucide-react';
import type {
  ElementAction,
  ElementCondition,
  ElementEffect,
  ElementRule,
  HmiElement,
  Role,
  SignatureMeaning
} from '../../shared/types';
import { animationPresets, applyAnimationPreset } from '../../shared/authoring';
import { useStudioStore } from '../store';
import { createTranslator, type Locale } from '../i18n';

type InspectorTab = 'basic' | 'binding' | 'style' | 'animation' | 'actions' | 'security';

export function PropertiesInspector() {
  const { project, selectedElementId, updateSelectedElement, openTab } = useStudioStore();
  const locale = useStudioStore((state) => state.locale);
  const t = createTranslator(locale);
  const activeTab = useStudioStore((state) => state.tabs.find((tab) => tab.id === state.activeTabId));
  const [tab, setTab] = React.useState<InspectorTab>('animation');
  const [selectedPresetId, setSelectedPresetId] = React.useState('');
  const screen = activeTab?.kind === 'screen' ? project?.screens.find((item) => item.id === activeTab.resourceId) : undefined;
  const element = screen?.elements.find((item) => item.id === selectedElementId);
  const tags = project?.tags ?? [];
  const screens = project?.screens ?? [];
  const scripts = project?.scripts ?? [];
  const imageResources = (project?.studioResources ?? []).filter((resource) => resource.type === 'image' || resource.type === 'svg');

  function update(patch: Partial<HmiElement>) {
    updateSelectedElement(patch);
  }

  if (!element) {
    return (
      <aside className="properties inspector-panel">
        <header className="inspector-head">
          <strong>{t('properties')}</strong>
          <span>{t('none')}</span>
        </header>
        <div className="empty-inspector">
          <strong>{t('selectObjectRequired')}</strong>
          <p>{t('selectObjectHelp')}</p>
          <button type="button" onClick={() => openTab({ id: 'commandPalette', title: t('commandPalette'), kind: 'commandPalette' })}>
            {t('openCommandPalette')}
          </button>
        </div>
      </aside>
    );
  }

  const labels = inspectorLabels(locale);
  const rules = element.rules ?? [];
  const primaryRule = rules[0] ?? newRule(labels.animationRule);
  const tagNames = tags.map((item) => item.name);
  const availablePresets = animationPresets.filter((preset) => preset.targetKinds.includes(element.kind));
  const presetTag = element.bindings?.stateTag ?? element.bindings?.valueTag ?? element.tagName ?? tagNames[0];

  function updateRules(nextRules: ElementRule[]) {
    update({ rules: nextRules });
  }

  function updatePrimaryRule(patch: Partial<ElementRule>) {
    updateRules([{ ...primaryRule, ...patch }, ...rules.slice(1)]);
  }

  function updateRuleConditions(conditions: ElementCondition[]) {
    updatePrimaryRule({ conditions });
  }

  function updateRuleEffects(effects: ElementEffect[]) {
    updatePrimaryRule({ effects });
  }

  function updateRuleActions(actions: ElementAction[]) {
    updatePrimaryRule({ actions });
  }

  function applyPreset() {
    const presetId = selectedPresetId || availablePresets[0]?.id;
    if (!presetId || !element) return;
    const next = applyAnimationPreset(element, presetId, presetTag);
    update({
      tagName: next.tagName,
      bindings: next.bindings,
      rules: next.rules,
      color: next.color
    });
  }

  return (
    <aside className="properties inspector-panel">
      <header className="inspector-head">
        <div>
          <strong>{t('properties')} - {element.label}</strong>
          <span>{element.kind} / {element.id}</span>
        </div>
        <button type="button" title={t('commandPalette')} onClick={() => openTab({ id: 'commandPalette', title: t('commandPalette'), kind: 'commandPalette' })}>
          <Settings2 size={15} />
        </button>
      </header>

      {(element.locked || element.hidden) && (
        <div className="inspector-state-banner">
          {element.locked && <span>{labels.lockedBanner}</span>}
          {element.hidden && <span>{labels.hiddenBanner}</span>}
        </div>
      )}

      <div className="inspector-tabs">
        {tabItems(t).map((item) => (
          <button key={item.id} type="button" className={tab === item.id ? 'active' : ''} title={item.label} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'basic' && (
        <section className="inspector-section field-stack dense-fields">
          <label>{t('objectName')}<input value={element.label} onChange={(event) => update({ label: event.target.value })} /></label>
          <div className="four-col">
            <label>X<input type="number" value={Math.round(element.x)} onChange={(event) => update({ x: Number(event.target.value) })} /></label>
            <label>Y<input type="number" value={Math.round(element.y)} onChange={(event) => update({ y: Number(event.target.value) })} /></label>
            <label>W<input type="number" value={Math.round(element.width)} onChange={(event) => update({ width: Number(event.target.value) })} /></label>
            <label>H<input type="number" value={Math.round(element.height)} onChange={(event) => update({ height: Number(event.target.value) })} /></label>
          </div>
          <div className="two-col">
            <label>{t('rotation')}<input type="number" value={Math.round(element.rotation ?? 0)} onChange={(event) => update({ rotation: Number(event.target.value) })} /></label>
            <label>{t('layer')}<input value={element.layerId ?? 'Main'} onChange={(event) => update({ layerId: event.target.value })} /></label>
          </div>
          {(element.kind === 'pageLink' || element.targetScreenId) && (
            <label>{t('targetScreen')}
              <select value={element.targetScreenId ?? ''} onChange={(event) => update({ targetScreenId: event.target.value || undefined })}>
                <option value="">{t('none')}</option>
                {screens.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
          )}
          <div className="check-row">
            <label><input type="checkbox" checked={Boolean(element.locked)} onChange={(event) => update({ locked: event.target.checked })} />{t('lock')}</label>
            <label><input type="checkbox" checked={Boolean(element.hidden)} onChange={(event) => update({ hidden: event.target.checked })} />{t('hidden')}</label>
          </div>
        </section>
      )}

      {tab === 'binding' && (
        <section className="inspector-section field-stack dense-fields">
          <TagSelect label={t('tag')} value={element.tagName} tags={tagNames} noneLabel={t('none')} onChange={(tagName) => update({ tagName, bindings: { ...element.bindings, valueTag: tagName, writeTag: tagName } })} />
          <TagSelect label={t('valueBinding')} value={element.bindings?.valueTag} tags={tagNames} noneLabel={t('none')} onChange={(valueTag) => update({ bindings: { ...element.bindings, valueTag } })} />
          <TagSelect label={t('writeBinding')} value={element.bindings?.writeTag} tags={tagNames} noneLabel={t('none')} onChange={(writeTag) => update({ bindings: { ...element.bindings, writeTag } })} />
          <TagSelect label={t('stateBinding')} value={element.bindings?.stateTag} tags={tagNames} noneLabel={t('none')} onChange={(stateTag) => update({ bindings: { ...element.bindings, stateTag } })} />
          <TagSelect label={labels.imageOrColorTag} value={element.bindings?.imageTag ?? element.bindings?.colorTag} tags={tagNames} noneLabel={t('none')} onChange={(imageTag) => update({ bindings: { ...element.bindings, imageTag } })} />
          {element.kind === 'image' && (
            <>
              <label>{t('imageResource')}
                <select
                  value={element.resourceId ?? ''}
                  onChange={(event) => {
                    const resource = imageResources.find((item) => item.id === event.target.value);
                    update({
                      resourceId: resource?.id,
                      resourcePath: resource?.path,
                      label: resource?.name ?? element.label
                    });
                  }}
                >
                  <option value="">{t('noImageSelected')}</option>
                  {imageResources.map((resource) => (
                    <option key={resource.id} value={resource.id}>{resource.name}</option>
                  ))}
                </select>
              </label>
              <div className="property-note">{labels.imageResourceNote}</div>
            </>
          )}
        </section>
      )}

      {tab === 'style' && (
        <section className="inspector-section field-stack dense-fields">
          <label>{t('fillColor')}<input type="color" value={element.color ?? '#263644'} onChange={(event) => update({ color: event.target.value })} /></label>
          <div className="style-swatch-row">
            {['#253646', '#2f8a56', '#3d6a8c', '#8a3a34', '#b38d45', '#3f4a55'].map((color) => (
              <button key={color} type="button" style={{ background: color }} title={color} onClick={() => update({ color })} />
            ))}
          </div>
          <div className="property-note">{t('styleHelp')}</div>
        </section>
      )}

      {tab === 'animation' && (
        <section className="inspector-section animation-editor">
          <div className="preset-strip">
            <div>
              <strong>{t('applyPreset')}</strong>
              <span>{availablePresets.length ? labels.presetHelp : labels.noPreset}</span>
            </div>
            <select value={selectedPresetId} onChange={(event) => setSelectedPresetId(event.target.value)} disabled={availablePresets.length === 0}>
              <option value="">{t('autoSelect')}</option>
              {availablePresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
            </select>
            <button type="button" disabled={availablePresets.length === 0} onClick={applyPreset}>{t('applyTemplate')}</button>
          </div>

          <div className="switch-line">
            <span>{t('animationEnabled')}</span>
            <input type="checkbox" checked={primaryRule.enabled} onChange={(event) => updatePrimaryRule({ enabled: event.target.checked })} />
          </div>

          <div className="rule-block">
            <div className="rule-block-title">
              <strong>{t('conditions')}</strong>
              <select value={primaryRule.logic} onChange={(event) => updatePrimaryRule({ logic: event.target.value as ElementRule['logic'] })}>
                <option value="AND">{t('ruleConditionModeAll')}</option>
                <option value="OR">{t('ruleConditionModeAny')}</option>
              </select>
            </div>
            <ConditionRows conditions={primaryRule.conditions} tags={tagNames} labels={labels} noneLabel={t('none')} onChange={updateRuleConditions} />
          </div>

          <div className="rule-block">
            <div className="rule-block-title">
              <strong>{t('effects')}</strong>
              <button type="button" onClick={() => updateRuleEffects([...primaryRule.effects, newEffect()])}><Plus size={13} />{t('addEffect')}</button>
            </div>
            <EffectRows effects={primaryRule.effects} tags={tagNames} labels={labels} noneLabel={t('none')} onChange={updateRuleEffects} />
          </div>

          <div className="rule-block timing-grid">
            <label>{t('delayTime')}<input type="number" value={primaryRule.execution?.delayMs ?? 0} onChange={(event) => updatePrimaryRule({ execution: { maxCount: primaryRule.execution?.maxCount ?? 1, intervalMs: primaryRule.execution?.intervalMs ?? 0, delayMs: Number(event.target.value) } })} /><span>ms</span></label>
            <label>{t('durationTime')}<input type="number" value={primaryRule.execution?.intervalMs ?? 500} onChange={(event) => updatePrimaryRule({ execution: { maxCount: primaryRule.execution?.maxCount ?? 1, intervalMs: Number(event.target.value), delayMs: primaryRule.execution?.delayMs ?? 0 } })} /><span>ms</span></label>
            <label>{t('repeatCount')}<input type="number" value={primaryRule.execution?.maxCount ?? 1} onChange={(event) => updatePrimaryRule({ execution: { maxCount: Number(event.target.value), intervalMs: primaryRule.execution?.intervalMs ?? 500, delayMs: primaryRule.execution?.delayMs ?? 0 } })} /><span>{labels.times}</span></label>
          </div>

          <div className="preview-row">
            <button type="button" onClick={() => openTab({ id: 'preview', title: t('preview'), kind: 'preview' })}><Play size={14} />{t('preview')}</button>
            <select defaultValue="current"><option value="current">{t('currentObject')}</option><option value="screen">{t('currentScreen')}</option></select>
          </div>
        </section>
      )}

      {tab === 'actions' && (
        <section className="inspector-section animation-editor">
          <div className="rule-block-title">
            <strong>{t('actionSequence')}</strong>
            <button type="button" onClick={() => updateRuleActions([...primaryRule.actions, newAction(tagNames[0])])}><Plus size={13} />{t('addAction')}</button>
          </div>
          <ActionRows actions={primaryRule.actions} tags={tagNames} screens={screens.map((item) => ({ id: item.id, name: item.name }))} scripts={scripts.map((item) => ({ id: item.id, name: item.name }))} labels={labels} noneLabel={t('none')} onChange={updateRuleActions} />
        </section>
      )}

      {tab === 'security' && (
        <section className="inspector-section field-stack dense-fields">
          <label>{t('requiredRole')}<select value={element.security?.requiredRole ?? ''} onChange={(event) => update({ security: { ...element.security, requiredRole: (event.target.value || undefined) as Role | undefined } })}>
            <option value="">{t('none')}</option>
            {(['admin', 'engineer', 'operator', 'viewer'] as Role[]).map((role) => <option key={role} value={role}>{roleLabel(role, t)}</option>)}
          </select></label>
          <label className="check-inline"><input type="checkbox" checked={Boolean(element.security?.requireSignature)} onChange={(event) => update({ security: { ...element.security, requireSignature: event.target.checked } })} />{t('requireSignature')}</label>
          <label>{t('signatureMeaning')}<select value={element.security?.signatureMeaning ?? 'responsibility'} onChange={(event) => update({ security: { ...element.security, signatureMeaning: event.target.value as SignatureMeaning } })}>
            {(['responsibility', 'approval', 'review', 'acknowledgement', 'authorship'] as SignatureMeaning[]).map((meaning) => <option key={meaning} value={meaning}>{signatureMeaningLabel(meaning, t)}</option>)}
          </select></label>
        </section>
      )}
    </aside>
  );
}

function tabItems(t: ReturnType<typeof createTranslator>): Array<{ id: InspectorTab; label: string }> {
  return [
    { id: 'basic', label: t('basic') },
    { id: 'binding', label: t('binding') },
    { id: 'style', label: t('style') },
    { id: 'animation', label: t('effects') },
    { id: 'actions', label: t('actionsTab') },
    { id: 'security', label: t('security') }
  ];
}

function roleLabel(role: Role, t: ReturnType<typeof createTranslator>) {
  if (role === 'admin') return t('roleAdmin');
  if (role === 'engineer') return t('roleEngineer');
  if (role === 'operator') return t('roleOperator');
  return t('roleViewer');
}

function signatureMeaningLabel(meaning: SignatureMeaning, t: ReturnType<typeof createTranslator>) {
  if (meaning === 'approval') return t('signatureMeaningApproval');
  if (meaning === 'review') return t('signatureMeaningReview');
  if (meaning === 'acknowledgement') return t('signatureMeaningAcknowledgement');
  if (meaning === 'authorship') return t('signatureMeaningAuthorship');
  return t('signatureMeaningResponsibility');
}

function ConditionRows({
  conditions,
  tags,
  labels,
  noneLabel,
  onChange
}: {
  conditions: ElementCondition[];
  tags: string[];
  labels: InspectorLabels;
  noneLabel: string;
  onChange: (conditions: ElementCondition[]) => void;
}) {
  return (
    <div className="condition-table">
      <div className="rule-table-head"><span>{labels.tag}</span><span>{labels.compare}</span><span>{labels.value}</span><span /></div>
      {conditions.map((condition) => (
        <div key={condition.id} className="rule-table-row">
          <TagSelect value={condition.tagName} tags={tags} noneLabel={noneLabel} onChange={(tagName) => onChange(conditions.map((item) => item.id === condition.id ? { ...item, tagName } : item))} />
          <ConditionCompare condition={condition} labels={labels} onChange={(patch) => onChange(conditions.map((item) => item.id === condition.id ? { ...item, ...patch } : item))} />
          <ConditionValue condition={condition} labels={labels} onChange={(patch) => onChange(conditions.map((item) => item.id === condition.id ? { ...item, ...patch } : item))} />
          <button type="button" onClick={() => onChange(conditions.filter((item) => item.id !== condition.id))}><Trash2 size={13} /></button>
        </div>
      ))}
      <button type="button" className="add-inline" onClick={() => onChange([...conditions, newCondition(tags[0])])}><Plus size={13} />{labels.addCondition}</button>
    </div>
  );
}

function ConditionCompare({ condition, labels, onChange }: { condition: ElementCondition; labels: InspectorLabels; onChange: (patch: Partial<ElementCondition>) => void }) {
  return (
    <div className="condition-compare">
      <select value={condition.type} onChange={(event) => onChange(normalizeConditionType(event.target.value as ElementCondition['type']))}>
        <option value="always">{labels.always}</option>
        <option value="bit">{labels.bit}</option>
        <option value="word">{labels.word}</option>
        <option value="string">{labels.string}</option>
        <option value="schedule">{labels.schedule}</option>
        <option value="event">{labels.event}</option>
      </select>
      {condition.type === 'bit' && (
        <select value={condition.bitMode ?? 'on'} onChange={(event) => onChange({ bitMode: event.target.value as ElementCondition['bitMode'] })}>
          <option value="on">ON</option>
          <option value="off">OFF</option>
        </select>
      )}
      {condition.type === 'word' && (
        <select value={condition.operator ?? '>'} onChange={(event) => onChange({ operator: event.target.value as ElementCondition['operator'] })}>
          <option value=">">&gt;</option>
          <option value=">=">&gt;=</option>
          <option value="<">&lt;</option>
          <option value="<=">&lt;=</option>
          <option value="=">=</option>
          <option value="!=">!=</option>
          <option value="between">{labels.between}</option>
        </select>
      )}
      {condition.type === 'string' && (
        <select value={condition.operator ?? 'equals'} onChange={(event) => onChange({ operator: event.target.value as ElementCondition['operator'] })}>
          <option value="equals">{labels.equals}</option>
          <option value="notEquals">{labels.notEquals}</option>
          <option value="contains">{labels.contains}</option>
          <option value="startsWith">{labels.startsWith}</option>
          <option value="endsWith">{labels.endsWith}</option>
        </select>
      )}
    </div>
  );
}

function ConditionValue({ condition, labels, onChange }: { condition: ElementCondition; labels: InspectorLabels; onChange: (patch: Partial<ElementCondition>) => void }) {
  if (condition.type === 'always') return <span className="condition-static">{labels.alwaysTrue}</span>;
  if (condition.type === 'bit') return <span className="condition-static">{condition.bitMode === 'off' ? labels.offWhen : labels.onWhen}</span>;
  if (condition.type === 'event') {
    return (
      <select value={condition.event ?? 'click'} onChange={(event) => onChange({ event: event.target.value as ElementCondition['event'] })}>
        <option value="click">click</option>
        <option value="press">press</option>
        <option value="release">release</option>
        <option value="screen-open">screen open</option>
      </select>
    );
  }
  if (condition.type === 'schedule') {
    return <input value={condition.schedule ?? ''} placeholder="cron / HH:mm" onChange={(event) => onChange({ schedule: event.target.value })} />;
  }
  if (condition.operator === 'between') {
    return (
      <div className="condition-range">
        <input type="number" value={Number(condition.value ?? 0)} onChange={(event) => onChange({ value: Number(event.target.value) })} />
        <input type="number" value={Number(condition.secondValue ?? 100)} onChange={(event) => onChange({ secondValue: Number(event.target.value) })} />
      </div>
    );
  }
  return <input value={String(condition.value ?? '')} onChange={(event) => onChange({ value: condition.type === 'word' ? Number(event.target.value) : event.target.value })} />;
}

function EffectRows({
  effects,
  tags,
  labels,
  noneLabel,
  onChange
}: {
  effects: ElementEffect[];
  tags: string[];
  labels: InspectorLabels;
  noneLabel: string;
  onChange: (effects: ElementEffect[]) => void;
}) {
  return (
    <div className="effect-table">
      <div className="effect-head"><span /><span>{labels.effect}</span><span>{labels.setting}</span><span>{labels.preview}</span><span /></div>
      {effects.length === 0 && <div className="property-note">{labels.noEffects}</div>}
      {effects.map((effect) => (
        <div key={effect.id} className="effect-row">
          <GripVertical size={13} />
          <label className="effect-enabled"><input type="checkbox" checked={effect.enabled} onChange={(event) => onChange(effects.map((item) => item.id === effect.id ? { ...item, enabled: event.target.checked } : item))} />{labels.effectLabels[effect.type]}</label>
          <EffectValue effect={effect} tags={tags} labels={labels} noneLabel={noneLabel} onChange={(patch) => onChange(effects.map((item) => item.id === effect.id ? { ...item, ...patch } : item))} />
          <Eye size={14} />
          <button type="button" onClick={() => onChange(effects.filter((item) => item.id !== effect.id))}><Trash2 size={13} /></button>
        </div>
      ))}
    </div>
  );
}

function EffectValue({ effect, tags, labels, noneLabel, onChange }: { effect: ElementEffect; tags: string[]; labels: InspectorLabels; noneLabel: string; onChange: (patch: Partial<ElementEffect>) => void }) {
  return (
    <div className="effect-value">
      <select value={effect.type} onChange={(event) => onChange({ type: event.target.value as ElementEffect['type'] })}>
        {effectOrder.map((type) => <option key={type} value={type}>{labels.effectLabels[type]}</option>)}
      </select>
      {['fillColor', 'strokeColor', 'textColor'].includes(effect.type) && <input type="color" value={effect.color ?? '#66d36a'} onChange={(event) => onChange({ color: event.target.value })} />}
      {['moveX', 'moveY', 'width', 'height', 'rotate', 'slideFrame'].includes(effect.type) && <input type="number" value={Number(effect.value ?? 0)} onChange={(event) => onChange({ value: Number(event.target.value) })} />}
      {['blink', 'rotate'].includes(effect.type) && <input type="number" value={effect.periodMs ?? 500} onChange={(event) => onChange({ periodMs: Number(event.target.value) })} />}
      {['trackMove', 'image'].includes(effect.type) && <TagSelect value={effect.tagName} tags={tags} noneLabel={noneLabel} onChange={(tagName) => onChange({ tagName })} />}
    </div>
  );
}

function ActionRows({
  actions,
  tags,
  screens,
  scripts,
  labels,
  noneLabel,
  onChange
}: {
  actions: ElementAction[];
  tags: string[];
  screens: Array<{ id: string; name: string }>;
  scripts: Array<{ id: string; name: string }>;
  labels: InspectorLabels;
  noneLabel: string;
  onChange: (actions: ElementAction[]) => void;
}) {
  return (
    <div className="action-table">
      <div className="rule-table-head"><span>{labels.action}</span><span>{labels.target}</span><span>{labels.value}</span><span /></div>
      {actions.map((action) => (
        <div key={action.id} className="rule-table-row">
          <select value={action.type} onChange={(event) => onChange(actions.map((item) => item.id === action.id ? { ...item, type: event.target.value as ElementAction['type'] } : item))}>
            {actionOrder.map((type) => <option key={type} value={type}>{labels.actionLabels[type]}</option>)}
          </select>
          {action.type === 'script' ? (
            <select value={action.script ?? ''} onChange={(event) => onChange(actions.map((item) => item.id === action.id ? { ...item, script: event.target.value || undefined, tagName: undefined, targetScreenId: undefined } : item))}>
              <option value="">{labels.selectScript}</option>
              {scripts.map((script) => <option key={script.id} value={script.id}>{script.name}</option>)}
            </select>
          ) : ['screenNavigate', 'popupOpen', 'popupClose'].includes(action.type) ? (
            <select value={action.targetScreenId ?? ''} onChange={(event) => onChange(actions.map((item) => item.id === action.id ? { ...item, targetScreenId: event.target.value || undefined } : item))}>
              <option value="">{noneLabel}</option>
              {screens.map((screen) => <option key={screen.id} value={screen.id}>{screen.name}</option>)}
            </select>
          ) : (
            <TagSelect value={action.tagName} tags={tags} noneLabel={noneLabel} onChange={(tagName) => onChange(actions.map((item) => item.id === action.id ? { ...item, tagName } : item))} />
          )}
          {action.type === 'script'
            ? <span className="condition-static">{action.script ? labels.scriptExecution : labels.selectionRequired}</span>
            : ['screenNavigate', 'popupOpen', 'popupClose'].includes(action.type)
              ? <span className="condition-static">{labels.screenTransition}</span>
              : <input value={String(action.value ?? '')} onChange={(event) => onChange(actions.map((item) => item.id === action.id ? { ...item, value: event.target.value } : item))} />}
          <button type="button" onClick={() => onChange(actions.filter((item) => item.id !== action.id))}><Trash2 size={13} /></button>
        </div>
      ))}
    </div>
  );
}

function TagSelect({ label, value, tags, noneLabel, onChange }: { label?: string; value?: string; tags: string[]; noneLabel: string; onChange: (value?: string) => void }) {
  const control = (
    <select value={value ?? ''} onChange={(event) => onChange(event.target.value || undefined)}>
      <option value="">{noneLabel}</option>
      {tags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
    </select>
  );
  return label ? <label>{label}{control}</label> : control;
}

function normalizeConditionType(type: ElementCondition['type']): Partial<ElementCondition> {
  if (type === 'always') return { type, tagName: undefined, operator: undefined, value: undefined, secondValue: undefined };
  if (type === 'bit') return { type, bitMode: 'on', operator: undefined, value: undefined, secondValue: undefined };
  if (type === 'word') return { type, operator: '>', value: 1, secondValue: undefined };
  if (type === 'string') return { type, operator: 'equals', value: '' };
  if (type === 'event') return { type, event: 'click', operator: undefined, value: undefined, secondValue: undefined };
  return { type, schedule: '08:00-18:00', operator: undefined, value: undefined, secondValue: undefined };
}

function newRule(name: string): ElementRule {
  return {
    id: `rule-${Date.now()}`,
    name,
    enabled: true,
    logic: 'AND',
    conditions: [{ id: `condition-${Date.now()}`, type: 'always' }],
    effects: [],
    actions: [],
    execution: { maxCount: 1, intervalMs: 500, delayMs: 0 }
  };
}

function newCondition(tagName?: string): ElementCondition {
  return { id: `condition-${Date.now()}`, type: 'word', tagName, operator: '>', value: 1 };
}

function newEffect(type: ElementEffect['type'] = 'fillColor'): ElementEffect {
  const base: ElementEffect = { id: `effect-${type}-${Date.now()}-${Math.random().toString(16).slice(2)}`, type, enabled: true };
  if (type === 'visibility' || type === 'enabled') return { ...base, value: 1 };
  if (type === 'fillColor') return { ...base, color: '#66d36a' };
  if (type === 'blink') return { ...base, periodMs: 500 };
  if (['moveX', 'moveY', 'width', 'height', 'rotate', 'slideFrame'].includes(type)) return { ...base, value: type === 'rotate' ? 3 : 20 };
  return base;
}

function newAction(tagName?: string): ElementAction {
  return { id: `action-${Date.now()}`, type: 'tagWrite', enabled: true, tagName, value: 1 };
}

const effectOrder: ElementEffect['type'][] = [
  'visibility',
  'blink',
  'fillColor',
  'moveX',
  'moveY',
  'width',
  'height',
  'rotate',
  'slideFrame',
  'image',
  'enabled',
  'invert',
  'strokeColor',
  'textColor',
  'trackMove'
];

const actionOrder: ElementAction['type'][] = [
  'tagWrite',
  'bitSet',
  'bitReset',
  'bitToggle',
  'bitPulse',
  'wordSet',
  'wordAdd',
  'stringWrite',
  'screenNavigate',
  'popupOpen',
  'popupClose',
  'script'
];

type InspectorLabels = ReturnType<typeof inspectorLabels>;

function inspectorLabels(locale: Locale) {
  const ko = locale === 'ko';
  return {
    animationRule: ko ? '애니메이션 규칙' : 'Animation rule',
    lockedBanner: ko ? '잠금 상태: 이동, 크기 변경, 삭제가 제한됩니다.' : 'Locked: move, resize, and delete are restricted.',
    hiddenBanner: ko ? '숨김 상태: Preview/Runtime에서 표시되지 않습니다.' : 'Hidden: not rendered in Preview/Runtime.',
    imageOrColorTag: ko ? '이미지/색상 태그' : 'Image/color tag',
    imageResourceNote: ko ? '리소스 화면에서 PNG/JPG/BMP/SVG 파일을 가져온 뒤 이미지 오브젝트에 연결합니다.' : 'Import PNG/JPG/BMP/SVG in Resources, then bind it to this image object.',
    presetHelp: ko ? '태그와 임계값만 바꾸면 Preview에 바로 반영됩니다.' : 'Change tags and thresholds, then preview immediately.',
    noPreset: ko ? '이 오브젝트에 맞는 preset은 아직 준비 중입니다.' : 'Preset for this object is planned.',
    tag: ko ? '태그' : 'Tag',
    compare: ko ? '비교' : 'Compare',
    value: ko ? '값' : 'Value',
    addCondition: ko ? '조건 추가' : 'Add condition',
    always: ko ? '항상' : 'Always',
    bit: ko ? '비트' : 'Bit',
    word: ko ? '워드' : 'Word',
    string: ko ? '문자열' : 'String',
    schedule: ko ? '스케줄' : 'Schedule',
    event: ko ? '이벤트' : 'Event',
    between: ko ? '범위' : 'Between',
    equals: ko ? '같음' : 'Equals',
    notEquals: ko ? '같지 않음' : 'Not equals',
    contains: ko ? '포함' : 'Contains',
    startsWith: ko ? '시작 문자' : 'Starts with',
    endsWith: ko ? '끝 문자' : 'Ends with',
    alwaysTrue: ko ? '항상 참' : 'Always true',
    onWhen: ko ? 'ON일 때' : 'When ON',
    offWhen: ko ? 'OFF일 때' : 'When OFF',
    effect: ko ? '효과' : 'Effect',
    setting: ko ? '설정' : 'Setting',
    preview: ko ? '미리보기' : 'Preview',
    noEffects: ko ? '효과를 추가해야 Preview와 Runtime에서 애니메이션이 적용됩니다.' : 'Add an effect to apply animation in Preview and Runtime.',
    times: ko ? '회' : 'times',
    action: ko ? '동작' : 'Action',
    target: ko ? '대상' : 'Target',
    selectScript: ko ? '스크립트 선택' : 'Select script',
    scriptExecution: ko ? 'Sandbox 실행' : 'Sandbox execution',
    selectionRequired: ko ? '선택 필요' : 'Selection required',
    screenTransition: ko ? '화면 전환' : 'Screen transition',
    effectLabels: {
      visibility: ko ? '가시성' : 'Visibility',
      enabled: ko ? '사용 가능' : 'Enabled',
      blink: ko ? '점멸' : 'Blink',
      invert: ko ? '반전' : 'Invert',
      fillColor: ko ? '채우기 색상' : 'Fill color',
      strokeColor: ko ? '선 색상' : 'Stroke color',
      textColor: ko ? '문자 색상' : 'Text color',
      moveX: ko ? 'X 이동' : 'Move X',
      moveY: ko ? 'Y 이동' : 'Move Y',
      width: ko ? '너비' : 'Width',
      height: ko ? '높이' : 'Height',
      trackMove: ko ? '트랙 이동' : 'Track move',
      rotate: ko ? '회전' : 'Rotate',
      image: ko ? '이미지 변경' : 'Image change',
      slideFrame: ko ? '슬라이드 프레임' : 'Slide frame'
    } satisfies Record<ElementEffect['type'], string>,
    actionLabels: {
      tagWrite: ko ? '태그 쓰기' : 'Tag write',
      bitSet: ko ? '비트 Set' : 'Bit set',
      bitReset: ko ? '비트 Reset' : 'Bit reset',
      bitToggle: ko ? '비트 Toggle' : 'Bit toggle',
      bitPulse: ko ? '비트 Pulse' : 'Bit pulse',
      wordSet: ko ? '워드 Set' : 'Word set',
      wordAdd: ko ? '워드 연산' : 'Word add',
      stringWrite: ko ? '문자열 쓰기' : 'String write',
      screenNavigate: ko ? '화면 이동' : 'Screen navigate',
      popupOpen: ko ? '팝업 열기' : 'Open popup',
      popupClose: ko ? '팝업 닫기' : 'Close popup',
      script: ko ? '스크립트' : 'Script'
    } satisfies Record<ElementAction['type'], string>
  };
}
