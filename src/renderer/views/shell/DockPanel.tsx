import type { ReactNode } from 'react';

export function DockPanel({ title, children, footer, compact }: { title: string; children: ReactNode; footer?: ReactNode; compact?: boolean }) {
  return (
    <section className={compact ? 'dock-panel compact' : 'dock-panel'}>
      <header className="dock-panel-title">
        <strong>{title}</strong>
        <div className="dock-panel-tools">
          <span />
          <span />
        </div>
      </header>
      <div className="dock-panel-body">{children}</div>
      {footer && <footer className="dock-panel-footer">{footer}</footer>}
    </section>
  );
}
