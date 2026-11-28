import React from 'react';

// height (% of the shelf), width (px), colour
const SPINES = [
  [62, 34, '#5fc4b8'], [88, 26, '#f2b01e'], [74, 40, '#e4776b'], [95, 30, '#8fa8e0'],
  [58, 36, '#f2b01e'], [82, 28, '#5fc4b8'], [70, 44, '#c7a3e8'], [92, 26, '#e4776b'],
  [64, 32, '#8fa8e0'], [80, 38, '#f2b01e'], [56, 30, '#5fc4b8'],
];

export default function AuthShell({ title, subtitle, footer, children }) {
  return (
    <div className="auth">
      <aside className="auth-art" aria-hidden="true">
        <div className="auth-brand">Library Manager</div>
        <p className="auth-tag">Find a book. Borrow it. Bring it back.</p>
        <div className="spines">
          {SPINES.map(([h, w, c], i) => (
            <span key={i} style={{ height: `${h}%`, width: w, background: c, '--i': i }} />
          ))}
        </div>
      </aside>
      <section className="auth-panel">
        <div className="auth-box">
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
          <p className="auth-footer">{footer}</p>
        </div>
      </section>
    </div>
  );
}
