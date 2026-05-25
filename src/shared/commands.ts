import type { Command, CommandScope, CommandStatus, ShortcutBinding } from './types';

type CommandInput = Omit<Command, 'enabled' | 'status' | 'category'> & {
  category?: string;
  status?: CommandStatus;
  disabledReason?: string;
};

function command(input: CommandInput): Command {
  const status = input.status ?? 'enabled';
  return {
    ...input,
    category: input.category ?? scopeLabel(input.scope),
    status,
    enabled: status === 'enabled'
  };
}

export const studioCommands: Command[] = [
  command({ id: 'project.new', label: '새 프로젝트', description: '위자드를 통해 새 Oryx 프로젝트를 만듭니다.', scope: 'project', defaultShortcut: 'Ctrl+N' }),
  command({ id: 'project.open', label: '열기', description: '.oryx 프로젝트 파일을 엽니다.', scope: 'project', defaultShortcut: 'Ctrl+O' }),
  command({ id: 'project.save', label: '저장', description: '현재 프로젝트를 저장합니다.', scope: 'project', defaultShortcut: 'Ctrl+S' }),
  command({ id: 'project.saveAs', label: '다른 이름 저장', description: '현재 프로젝트를 새 .oryx 파일로 저장합니다.', scope: 'project', defaultShortcut: 'Ctrl+Shift+S' }),
  command({ id: 'tabs.screens', label: '화면 관리자', description: '화면 생성, 복제, 이름 변경, 저장 설정을 엽니다.', scope: 'screen' }),
  command({ id: 'tabs.tags', label: '태그 편집기', description: '태그 표 편집기를 엽니다.', scope: 'tool' }),
  command({ id: 'tabs.tagBrowser', label: '태그 브라우저', description: '태그 그룹, UDT, 주소 검색을 엽니다.', scope: 'tool' }),
  command({ id: 'tabs.connections', label: '연결 편집기', description: '통신 연결과 드라이버 설정을 엽니다.', scope: 'tool' }),
  command({ id: 'tabs.symbols', label: '심볼 라이브러리', description: '사용자 심볼, 벡터 심볼, 템플릿을 엽니다.', scope: 'tool' }),
  command({ id: 'tabs.templates', label: '템플릿 라이브러리', description: '화면 템플릿과 심볼 Wizard를 엽니다.', scope: 'tool' }),
  command({ id: 'tabs.alarms', label: '알람 편집기', description: '알람 규칙 편집기를 엽니다.', scope: 'tool' }),
  command({ id: 'tabs.trends', label: '트렌드 편집기', description: '트렌드 그룹 편집기를 엽니다.', scope: 'tool' }),
  command({ id: 'tabs.recipes', label: '레시피 편집기', description: '레시피 정의와 태그 값을 편집합니다.', scope: 'tool' }),
  command({ id: 'tabs.resources', label: '리소스 편집기', description: '이미지, SVG, 폰트, 사운드 리소스를 관리합니다.', scope: 'tool' }),
  command({ id: 'tabs.security', label: '사용자 및 보안', description: '사용자, 역할, 권한을 편집합니다.', scope: 'tool' }),
  command({ id: 'tabs.scripts', label: '스크립트', description: 'Sandboxed JavaScript 스크립트 편집기를 엽니다.', scope: 'tool' }),
  command({ id: 'edit.undo', label: '실행 취소', description: '마지막 화면 편집 작업을 되돌립니다.', scope: 'edit', defaultShortcut: 'Ctrl+Z' }),
  command({ id: 'edit.redo', label: '다시 실행', description: '되돌린 화면 편집 작업을 다시 적용합니다.', scope: 'edit', defaultShortcut: 'Ctrl+Y' }),
  command({ id: 'edit.cut', label: '잘라내기', description: '선택한 오브젝트를 클립보드로 옮기고 삭제합니다.', scope: 'edit', defaultShortcut: 'Ctrl+X' }),
  command({ id: 'edit.copy', label: '복사', description: '선택한 오브젝트를 복사합니다.', scope: 'edit', defaultShortcut: 'Ctrl+C' }),
  command({ id: 'edit.paste', label: '붙여넣기', description: '복사한 오브젝트를 화면에 붙여넣습니다.', scope: 'edit', defaultShortcut: 'Ctrl+V' }),
  command({ id: 'edit.duplicate', label: '복제', description: '선택한 오브젝트를 바로 복제합니다.', scope: 'edit', defaultShortcut: 'Ctrl+D' }),
  command({ id: 'edit.copyStyle', label: '스타일 복사', description: '선택한 오브젝트의 색상, 크기, 회전, 바인딩, 규칙 스타일을 복사합니다.', scope: 'edit', defaultShortcut: 'Ctrl+Shift+C' }),
  command({ id: 'edit.pasteStyle', label: '스타일 붙여넣기', description: '스타일 클립보드의 속성을 선택 오브젝트에 적용합니다.', scope: 'edit', defaultShortcut: 'Ctrl+Shift+V' }),
  command({ id: 'object.delete', label: '삭제', description: '선택한 오브젝트를 삭제합니다.', scope: 'object', defaultShortcut: 'Delete' }),
  command({ id: 'object.group', label: '그룹', description: '선택한 오브젝트를 그룹으로 묶습니다.', scope: 'object', defaultShortcut: 'Ctrl+G' }),
  command({ id: 'object.ungroup', label: '그룹 해제', description: '선택한 그룹을 해제합니다.', scope: 'object', defaultShortcut: 'Ctrl+Shift+G' }),
  command({ id: 'object.bringFront', label: '앞으로', description: '선택한 오브젝트를 위 레이어로 보냅니다.', scope: 'object' }),
  command({ id: 'object.sendBack', label: '뒤로', description: '선택한 오브젝트를 아래 레이어로 보냅니다.', scope: 'object' }),
  command({ id: 'object.lock', label: '잠금', description: '선택한 오브젝트 편집을 잠급니다.', scope: 'object' }),
  command({ id: 'object.unlock', label: '잠금 해제', description: '선택한 오브젝트 잠금을 해제합니다.', scope: 'object' }),
  command({ id: 'object.show', label: '보이기', description: '선택한 오브젝트를 표시합니다.', scope: 'object' }),
  command({ id: 'object.hide', label: '숨기기', description: '선택한 오브젝트를 숨깁니다.', scope: 'object' }),
  command({ id: 'object.sameWidth', label: '같은 폭', description: '선택한 오브젝트 폭을 주 선택 오브젝트와 같게 만듭니다.', scope: 'object' }),
  command({ id: 'object.sameHeight', label: '같은 높이', description: '선택한 오브젝트 높이를 주 선택 오브젝트와 같게 만듭니다.', scope: 'object' }),
  command({ id: 'object.rotate90', label: '90도 회전', description: '선택한 오브젝트를 시계 방향으로 90도 회전합니다.', scope: 'object' }),
  command({ id: 'object.flipHorizontal', label: '좌우 뒤집기', description: '선택한 오브젝트를 좌우로 뒤집습니다.', scope: 'object' }),
  command({ id: 'object.flipVertical', label: '상하 뒤집기', description: '선택한 오브젝트를 상하로 뒤집습니다.', scope: 'object' }),
  command({ id: 'align.left', label: '왼쪽 정렬', description: '선택한 오브젝트를 왼쪽 기준으로 맞춥니다.', scope: 'align' }),
  command({ id: 'align.centerX', label: '가로 가운데', description: '선택한 오브젝트를 가로 가운데로 맞춥니다.', scope: 'align' }),
  command({ id: 'align.right', label: '오른쪽 정렬', description: '선택한 오브젝트를 오른쪽 기준으로 맞춥니다.', scope: 'align' }),
  command({ id: 'align.top', label: '위쪽 정렬', description: '선택한 오브젝트를 위쪽 기준으로 맞춥니다.', scope: 'align' }),
  command({ id: 'align.centerY', label: '세로 가운데', description: '선택한 오브젝트를 세로 가운데로 맞춥니다.', scope: 'align' }),
  command({ id: 'align.bottom', label: '아래쪽 정렬', description: '선택한 오브젝트를 아래쪽 기준으로 맞춥니다.', scope: 'align' }),
  command({ id: 'distribute.horizontal', label: '가로 간격 균등', description: '세 개 이상의 오브젝트 가로 간격을 균등하게 배치합니다.', scope: 'align' }),
  command({ id: 'distribute.vertical', label: '세로 간격 균등', description: '세 개 이상의 오브젝트 세로 간격을 균등하게 배치합니다.', scope: 'align' }),
  command({ id: 'grid.toggle', label: '스냅 그리드 전환', description: '캔버스 스냅 그리드를 켜거나 끕니다.', scope: 'screen' }),
  command({ id: 'view.fit', label: '화면 맞춤', description: '편집 캔버스 줌을 화면에 맞춥니다.', scope: 'layout' }),
  command({ id: 'layout.reset', label: '레이아웃 초기화', description: '좌측, 우측, 하단 패널 크기를 기본값으로 되돌립니다.', scope: 'layout' }),
  command({ id: 'preview.toggle', label: '시뮬레이터 시작/중지', description: 'Studio Preview 시뮬레이터를 시작하거나 중지합니다.', scope: 'preview', defaultShortcut: 'F5' }),
  command({ id: 'preview.open', label: 'Preview 열기', description: '현재 화면 Preview 탭을 엽니다.', scope: 'preview' }),
  command({ id: 'validation.run', label: '검증 실행', description: '프로젝트 태그, 주소, 화면 규칙을 검증합니다.', scope: 'validation', defaultShortcut: 'Ctrl+F7' }),
  command({ id: 'tabs.validation', label: '검증 센터', description: '검증 결과와 증거를 확인합니다.', scope: 'validation' }),
  command({ id: 'tabs.commandPalette', label: '명령 팔레트', description: '명령과 단축키를 검색합니다.', scope: 'tool', defaultShortcut: 'Ctrl+Shift+P' }),
  command({ id: 'transfer.package', label: '배포 패키지 생성', description: 'Runtime 배포 번들을 생성합니다.', scope: 'transfer' }),
  command({ id: 'transfer.deploy', label: '전송', description: '현재 배포 프로필로 Runtime 패키지를 생성합니다.', scope: 'transfer' }),
  command({ id: 'help.manual', label: '사용 설명서', description: '사용자 매뉴얼 뷰어는 v1 이후 제공합니다.', scope: 'tool', category: '도움말', status: 'planned', disabledReason: '사용자 매뉴얼 뷰어는 아직 준비 중입니다.' }),
  command({ id: 'help.about', label: '정보', description: '제품 정보와 버전 대화상자는 v1 이후 제공합니다.', scope: 'tool', category: '도움말', status: 'planned', disabledReason: '정보 대화상자는 아직 준비 중입니다.' })
];

export const studioCommandById = new Map(studioCommands.map((item) => [item.id, item]));

export function defaultShortcutBindings(): ShortcutBinding[] {
  return studioCommands
    .filter((item) => item.defaultShortcut && item.status === 'enabled')
    .map((item) => ({ commandId: item.id, shortcut: item.defaultShortcut! }));
}

export function findCommand(query: string): Command[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return studioCommands;
  return studioCommands.filter((item) => `${item.label} ${item.description} ${item.id} ${item.scope} ${item.category}`.toLowerCase().includes(normalized));
}

export function commandTooltip(commandId: string, shortLabel?: string): string {
  const command = studioCommandById.get(commandId);
  if (!command) return shortLabel ?? commandId;
  const label = shortLabel ?? command.label;
  const shortcut = command.defaultShortcut ? ` (${command.defaultShortcut})` : '';
  if (command.status === 'planned') return `${label}${shortcut} - 준비 중: ${command.disabledReason ?? command.description}`;
  if (command.status === 'disabled') return `${label}${shortcut} - 비활성: ${command.disabledReason ?? command.description}`;
  return `${label}${shortcut}: ${command.description}`;
}

export function commandStatusLabel(status: CommandStatus): string {
  if (status === 'enabled') return '동작';
  if (status === 'disabled') return '비활성';
  return '준비 중';
}

function scopeLabel(scope: CommandScope): string {
  switch (scope) {
    case 'project':
      return '프로젝트';
    case 'screen':
      return '화면';
    case 'edit':
      return '편집';
    case 'object':
      return '오브젝트';
    case 'align':
      return '정렬';
    case 'preview':
      return '미리보기';
    case 'transfer':
      return '전송';
    case 'validation':
      return '검증';
    case 'layout':
      return '레이아웃';
    case 'tool':
    default:
      return '도구';
  }
}
