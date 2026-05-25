import React from 'react';
import type { NewProjectDriverPreset, NewProjectOptions, NewProjectScreenTemplate } from '../../shared/types';
import { useStudioStore } from '../store';

const resolutionPresets = [
  { id: '1920x1080', label: '1920 x 1080', width: 1920, height: 1080 },
  { id: '1366x768', label: '1366 x 768', width: 1366, height: 768 },
  { id: '1280x800', label: '1280 x 800', width: 1280, height: 800 },
  { id: '1024x768', label: '1024 x 768', width: 1024, height: 768 },
  { id: 'custom', label: '사용자 지정', width: 1920, height: 1080 }
] as const;

type ResolutionPresetId = (typeof resolutionPresets)[number]['id'];

const templates: Array<{ id: NewProjectScreenTemplate; label: string; description: string }> = [
  { id: 'purified-water-isa101', label: '정제수 제조·분배 ISA-101', description: '제약회사 정제수 제조, 저장, 분배 Loop 샘플과 Part 11 기록 화면을 생성합니다.' },
  { id: 'blank', label: '빈 화면', description: '오브젝트 없이 깨끗한 화면 하나로 시작합니다.' },
  { id: 'pump-tank', label: '펌프/탱크 기본 화면', description: '탱크, 펌프, 밸브, 수치 표시를 자동 배치합니다.' },
  { id: 'overview-nav', label: '개요 + 하단 내비게이션', description: '기본 화면과 하단 메뉴를 함께 만듭니다.' }
];

const drivers: Array<{ id: NewProjectDriverPreset; label: string; description: string }> = [
  { id: 'purified-water-simulated', label: 'Simulated PW Driver', description: '정제수 샘플 태그를 내부 시뮬레이터로 스캔합니다.' },
  { id: 'none', label: '없음', description: '연결 없이 화면 작화부터 시작합니다.' },
  { id: 'simulated', label: 'Simulated Driver', description: '범용 내부 시뮬레이터 태그를 생성합니다.' },
  { id: 'ls-xgk-xgt-readonly', label: 'LS XGK/XGT Server 읽기 전용', description: '192.168.0.210:2004 XGT Server 프로필을 저장하되 기본 비활성 상태로 둡니다.' },
  { id: 'ls-xgk-xgt-tcp', label: 'LS XGK/XGT Server TCP', description: 'XGT Server TCP 기본값 192.168.0.210:2004를 사용합니다.' },
  { id: 'ls-xgk-modbus-tcp', label: 'LS XGK Modbus TCP', description: 'LS XGK Modbus TCP 프리셋으로 시작합니다.' },
  { id: 'modbus-rtu', label: 'Modbus RTU', description: '시리얼 RTU 연결 템플릿을 만듭니다.' }
];

export function NewProjectWizard() {
  const flow = useStudioStore((state) => state.newProjectFlow);
  const cancelNewProject = useStudioStore((state) => state.cancelNewProject);
  const discardAndShowNewProjectWizard = useStudioStore((state) => state.discardAndShowNewProjectWizard);
  const saveAndShowNewProjectWizard = useStudioStore((state) => state.saveAndShowNewProjectWizard);
  const completeNewProject = useStudioStore((state) => state.completeNewProject);
  const [name, setName] = React.useState('정제수 제조·분배 프로젝트');
  const [author, setAuthor] = React.useState('');
  const [customer, setCustomer] = React.useState('');
  const [resolutionPreset, setResolutionPreset] = React.useState<ResolutionPresetId>('1920x1080');
  const [width, setWidth] = React.useState(1920);
  const [height, setHeight] = React.useState(1080);
  const [backgroundColor, setBackgroundColor] = React.useState('#d8dde1');
  const [screenTemplate, setScreenTemplate] = React.useState<NewProjectScreenTemplate>('purified-water-isa101');
  const [driverPreset, setDriverPreset] = React.useState<NewProjectDriverPreset>('purified-water-simulated');
  const [includeXgkSampleTags, setIncludeXgkSampleTags] = React.useState(true);
  const [xgtHost, setXgtHost] = React.useState('192.168.0.210');
  const [xgtPort, setXgtPort] = React.useState(2004);

  React.useEffect(() => {
    if (screenTemplate === 'purified-water-isa101') {
      setName((current) => current.trim() && current !== 'Untitled Oryx Project' ? current : '정제수 제조·분배 프로젝트');
      setResolutionPreset('1920x1080');
      setWidth(1920);
      setHeight(1080);
      setBackgroundColor('#d8dde1');
      setDriverPreset('purified-water-simulated');
      setIncludeXgkSampleTags(true);
    }
  }, [screenTemplate]);

  if (flow === 'idle') return null;

  function selectResolution(value: ResolutionPresetId) {
    setResolutionPreset(value);
    const preset = resolutionPresets.find((item) => item.id === value);
    if (preset && preset.id !== 'custom') {
      setWidth(preset.width);
      setHeight(preset.height);
    }
  }

  function complete() {
    const options: NewProjectOptions = {
      name: name.trim() || 'Untitled Oryx Project',
      author: author.trim() || undefined,
      customer: customer.trim() || undefined,
      width: clampDimension(width, 320, 7680),
      height: clampDimension(height, 240, 4320),
      backgroundColor,
      screenTemplate,
      driverPreset,
      includeXgkSampleTags: (driverPreset === 'ls-xgk-xgt-tcp' || driverPreset === 'ls-xgk-xgt-readonly' || screenTemplate === 'purified-water-isa101') && includeXgkSampleTags,
      xgtHost: xgtHost.trim() || '192.168.0.210',
      xgtPort: clampDimension(xgtPort, 1, 65535)
    };
    void completeNewProject(options);
  }

  return (
    <div className="modal-backdrop" role="presentation">
      {flow === 'confirm' ? (
        <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="new-project-confirm-title">
          <header>
            <strong id="new-project-confirm-title">기존 프로젝트 저장</strong>
            <button type="button" onClick={cancelNewProject} title="취소">×</button>
          </header>
          <p>현재 프로젝트에 저장되지 않은 변경 사항이 있습니다. 새 프로젝트를 만들기 전에 어떻게 처리할까요?</p>
          <footer>
            <button type="button" className="primary" onClick={() => void saveAndShowNewProjectWizard()}>저장 후 계속</button>
            <button type="button" onClick={discardAndShowNewProjectWizard}>저장 안 함</button>
            <button type="button" onClick={cancelNewProject}>취소</button>
          </footer>
        </section>
      ) : (
        <section className="new-project-dialog" role="dialog" aria-modal="true" aria-labelledby="new-project-wizard-title">
          <header>
            <div>
              <strong id="new-project-wizard-title">새 프로젝트 위자드</strong>
              <span>해상도, 첫 화면 템플릿, PLC/드라이버 프리셋을 선택하면 바로 작화를 시작할 수 있습니다.</span>
            </div>
            <button type="button" onClick={cancelNewProject} title="취소">×</button>
          </header>

          <div className="wizard-grid">
            <section className="wizard-section">
              <h3>1. 프로젝트</h3>
              <label>
                <span>프로젝트명</span>
                <input value={name} onChange={(event) => setName(event.target.value)} autoFocus />
              </label>
              <div className="wizard-two-columns">
                <label>
                  <span>작성자</span>
                  <input value={author} onChange={(event) => setAuthor(event.target.value)} placeholder="선택" />
                </label>
                <label>
                  <span>고객명</span>
                  <input value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="선택" />
                </label>
              </div>
            </section>

            <section className="wizard-section">
              <h3>2. 해상도와 화면 배경</h3>
              <label>
                <span>해상도</span>
                <select value={resolutionPreset} onChange={(event) => selectResolution(event.target.value as ResolutionPresetId)}>
                  {resolutionPresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}
                </select>
              </label>
              <div className="wizard-three-columns">
                <label>
                  <span>너비</span>
                  <input type="number" min={320} max={7680} value={width} disabled={resolutionPreset !== 'custom'} onChange={(event) => setWidth(Number(event.target.value))} />
                </label>
                <label>
                  <span>높이</span>
                  <input type="number" min={240} max={4320} value={height} disabled={resolutionPreset !== 'custom'} onChange={(event) => setHeight(Number(event.target.value))} />
                </label>
                <label>
                  <span>배경색</span>
                  <input type="color" value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} />
                </label>
              </div>
            </section>

            <section className="wizard-section">
              <h3>3. 첫 화면 템플릿</h3>
              <div className="choice-list">
                {templates.map((template) => (
                  <button key={template.id} type="button" className={screenTemplate === template.id ? 'active' : ''} onClick={() => setScreenTemplate(template.id)}>
                    <strong>{template.label}</strong>
                    <span>{template.description}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="wizard-section">
              <h3>4. PLC/드라이버</h3>
              <label>
                <span>프리셋</span>
                <select value={driverPreset} onChange={(event) => setDriverPreset(event.target.value as NewProjectDriverPreset)}>
                  {drivers.map((driver) => <option key={driver.id} value={driver.id}>{driver.label}</option>)}
                </select>
              </label>
              <p className="wizard-help">{drivers.find((driver) => driver.id === driverPreset)?.description}</p>
              {(driverPreset === 'ls-xgk-xgt-tcp' || driverPreset === 'ls-xgk-xgt-readonly' || screenTemplate === 'purified-water-isa101') && (
                <>
                  <div className="wizard-two-columns">
                    <label>
                      <span>Host</span>
                      <input value={xgtHost} onChange={(event) => setXgtHost(event.target.value)} />
                    </label>
                    <label>
                      <span>Port</span>
                      <input type="number" min={1} max={65535} value={xgtPort} onChange={(event) => setXgtPort(Number(event.target.value))} />
                    </label>
                  </div>
                  <label className="wizard-check">
                    <input type="checkbox" checked={includeXgkSampleTags} onChange={(event) => setIncludeXgkSampleTags(event.target.checked)} />
                    <span>XGK 읽기 샘플 태그 생성: D200 uint16, D202 real32</span>
                  </label>
                </>
              )}
            </section>
          </div>

          <footer>
            <button type="button" onClick={cancelNewProject}>취소</button>
            <button type="button" className="primary" onClick={complete}>프로젝트 만들기</button>
          </footer>
        </section>
      )}
    </div>
  );
}

function clampDimension(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}
