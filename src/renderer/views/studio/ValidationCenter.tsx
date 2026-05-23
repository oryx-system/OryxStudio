import React from 'react';
import { FileDown, PlayCircle } from 'lucide-react';
import { useStudioStore } from '../../store';
import { createTranslator } from '../../i18n';

export function ValidationCenter() {
  const { project, validationIssues, runValidation, exportValidationEvidence } = useStudioStore();
  const t = createTranslator(useStudioStore((state) => state.locale));
  const [evidencePath, setEvidencePath] = React.useState('');
  if (!project) return null;
  const issues = validationIssues.length ? validationIssues : project.validationRuns[0]?.issues ?? [];
  const latestRun = project.validationRuns[0];

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <h2>{t('validationCenter')}</h2>
        <div className="heading-actions">
          <button onClick={() => void runValidation()}><PlayCircle size={16} />{t('validateProject')}</button>
          <button onClick={async () => setEvidencePath(await exportValidationEvidence())}><FileDown size={16} />Evidence Export</button>
        </div>
      </div>
      <div className="validation-summary">
        <div><strong>{project.tags.length}</strong><span>{t('tags')}</span></div>
        <div><strong>{project.screens.length}</strong><span>{t('screens')}</span></div>
        <div><strong>{project.symbols.length}</strong><span>{t('symbolLibrary')}</span></div>
        <div><strong>{project.validationRuns.length}</strong><span>Runs</span></div>
      </div>
      {(evidencePath || latestRun?.evidencePath) && (
        <div className="evidence-path">
          <strong>Evidence</strong>
          <code>{evidencePath || latestRun?.evidencePath}</code>
        </div>
      )}
      {latestRun?.hardwareTests?.length ? (
        <div className="diagnostic-list validation-list">
          {latestRun.hardwareTests.map((test) => (
            <div key={test.connectionId} className={`diagnostic ${test.hardwareStatus === 'failed' ? 'error' : test.hardwareStatus === 'skipped' ? 'warning' : 'info'}`}>
              <span>{test.hardwareStatus}</span>
              <strong>{test.connectionName}</strong>
              <em>{test.message}</em>
            </div>
          ))}
        </div>
      ) : null}
      <div className="diagnostic-list validation-list">
        {(issues.length ? issues : [{ severity: 'info' as const, source: 'Validation', message: t('ready') }]).map((issue, index) => (
          <div key={`${issue.source}-${index}`} className={`diagnostic ${issue.severity}`}>
            <span>{issue.severity}</span>
            <strong>{issue.source}</strong>
            <em>{issue.message}</em>
          </div>
        ))}
      </div>
    </section>
  );
}
