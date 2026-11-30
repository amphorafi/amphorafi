// Server rendered text effects. Motion is pure CSS, so they work before any script loads.

// Words rise out of a blur one after another. `view` waits until the block scrolls in.
export function BlurText({ lines, as: Tag = 'h2', className = '', delay = 0, view = false }) {
  let i = 0;
  return (
    <Tag className={`blur-text${view ? ' bt-view' : ''} ${className}`}>
      {lines.map((line, li) => (
        <span className="bt-line" key={li}>
          {line.text.split(' ').map((w, wi) => {
            const n = i++;
            return (
              <span key={wi} className={`bt-w${line.em ? ' em' : ''}`} style={{ '--i': n, '--d': `${delay}ms` }}>
                {w}
                {wi < line.text.split(' ').length - 1 ? ' ' : ''}
              </span>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}

// An endless, slow strip of items. Hover pauses it.
export function Marquee({ items }) {
  const row = (hidden) => (
    <ul className="mq-row" aria-hidden={hidden || undefined}>
      {items.map((it, i) => (
        <li key={i}>
          <i style={{ background: it.color }} />
          <b>{it.sym}</b>
          {it.name !== it.sym && <span>{it.name}</span>}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="mq">
      <div className="mq-track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
