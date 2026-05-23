import React from 'react';
import { LockKeyhole, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type { Permission, Role, UserAccount } from '../../../shared/types';
import { useStudioStore } from '../../store';

const roles: Role[] = ['admin', 'engineer', 'operator', 'viewer'];
const rolePermissions: Record<Role, Permission[]> = {
  admin: ['project.edit', 'runtime.operate', 'tag.write', 'alarm.ack', 'security.manage', 'deploy.create', 'signature.execute', 'records.export'],
  engineer: ['project.edit', 'runtime.operate', 'tag.write', 'alarm.ack', 'deploy.create', 'signature.execute', 'records.export'],
  operator: ['runtime.operate', 'tag.write', 'alarm.ack', 'signature.execute'],
  viewer: ['runtime.operate']
};

export function SecurityEditor() {
  const project = useStudioStore((state) => state.project);
  const saveUsers = useStudioStore((state) => state.saveUsers);
  if (!project) return null;
  const activeProject = project;

  function save(next: UserAccount[]) {
    void saveUsers(next);
  }

  function addUser() {
    save([
      ...activeProject.users,
      {
        id: `user-${Date.now()}`,
        username: `user${activeProject.users.length + 1}`,
        displayName: `User ${activeProject.users.length + 1}`,
        role: 'viewer',
        passwordHash: 'sha256:change-required',
        enabled: true,
        failedLoginCount: 0
      }
    ]);
  }

  function update(id: string, patch: Partial<UserAccount>) {
    save(activeProject.users.map((user) => (user.id === id ? { ...user, ...patch } : user)));
  }

  function remove(id: string) {
    save(activeProject.users.filter((user) => user.id !== id));
  }

  return (
    <section className="editor-panel">
      <div className="editor-heading">
        <LockKeyhole size={18} />
        <h2>사용자 및 보안</h2>
        <div className="heading-actions">
          <button onClick={addUser}><Plus size={16} />사용자 추가</button>
        </div>
      </div>
      <div className="security-layout">
        <div className="security-grid">
          <div className="grid-head">ID</div>
          <div className="grid-head">표시 이름</div>
          <div className="grid-head">역할</div>
          <div className="grid-head">상태</div>
          <div className="grid-head">실패</div>
          <div className="grid-head">동작</div>
          {activeProject.users.map((user) => (
            <React.Fragment key={user.id}>
              <input key={`${user.id}-username`} value={user.username} onChange={(event) => update(user.id, { username: event.target.value })} />
              <input key={`${user.id}-display`} value={user.displayName} onChange={(event) => update(user.id, { displayName: event.target.value })} />
              <select key={`${user.id}-role`} value={user.role} onChange={(event) => update(user.id, { role: event.target.value as Role })}>
                {roles.map((role) => <option key={role} value={role}>{role}</option>)}
              </select>
              <label key={`${user.id}-enabled`} className="check-inline">
                <input type="checkbox" checked={user.enabled} onChange={(event) => update(user.id, { enabled: event.target.checked })} />
                {user.enabled ? '활성' : '비활성'}
              </label>
              <span key={`${user.id}-fails`}>{user.failedLoginCount ?? 0}</span>
              <div key={`${user.id}-actions`} className="row-actions">
                <button disabled title="비밀번호 재설정은 Runtime Admin flow에서 구현 예정입니다."><ShieldCheck size={15} /></button>
                <button onClick={() => remove(user.id)} title="삭제"><Trash2 size={15} /></button>
              </div>
            </React.Fragment>
          ))}
        </div>
        <aside className="permission-panel">
          <h3>역할별 권한</h3>
          {roles.map((role) => (
            <div key={role} className="permission-card">
              <strong>{role}</strong>
              <span>{rolePermissions[role].join(', ')}</span>
            </div>
          ))}
          <p>전자서명 권한은 `signature.execute`로 분리되어 Runtime write/ack/signature flow에서 사용됩니다.</p>
        </aside>
      </div>
    </section>
  );
}
