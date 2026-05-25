import type { ScriptSnippet } from './types';

export const scriptSnippets: ScriptSnippet[] = [
  {
    id: 'object-color-from-tag',
    name: '태그 상태로 색상 변경',
    description: '등록 태그 값을 읽어 선택 오브젝트 색상을 운전/정지 색으로 변경합니다.',
    scope: 'object',
    trigger: 'object-click',
    code: "const run = tags.read('PUMP101.RUN');\nobject.setColor(run ? '#5bc879' : '#68727c');\naudit.log('오브젝트 색상을 태그 상태에 맞게 변경했습니다.');"
  },
  {
    id: 'direct-address-read',
    name: '직접 주소 읽기',
    description: '등록 태그 없이 PLC 직접 주소를 읽고 오브젝트 문구로 표시합니다.',
    scope: 'object',
    trigger: 'manual',
    code: "const value = plc.read({ kind: 'directAddress', connectionId: 'conn-ls-xgk-xgt', address: 'D200', dataType: 'number', dataFormat: 'uint16', wordOrder: 'low-high' });\nobject.setText(`D200 = ${value}`);"
  },
  {
    id: 'safe-write-request',
    name: '서명 필요한 쓰기 요청',
    description: '쓰기 의도를 생성합니다. Runtime에서는 권한, 확인, 전자서명, 감사 로그 경로를 통과해야 합니다.',
    scope: 'object',
    trigger: 'object-click',
    code: "await tags.write('PUMP101.CMD', 1, { requireSignature: true, reason: '펌프 기동 명령' });\naudit.log('펌프 기동 쓰기 요청을 생성했습니다.');"
  }
];
