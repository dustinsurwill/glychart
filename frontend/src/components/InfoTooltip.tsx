import { useState } from 'react'

interface Props {
  content: string
  below?: boolean  // show tooltip below the trigger instead of above
}

export function InfoTooltip({ content, below = false }: Props) {
  const [visible, setVisible] = useState(false)

  return (
    <span style={{ position: 'relative', display: 'inline-block', marginLeft: 4 }}>
      <span
        onMouseEnter={() => setVisible(true)}
        onMouseLeave={() => setVisible(false)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 14,
          height: 14,
          borderRadius: '50%',
          background: '#444',
          color: '#aaa',
          fontSize: 9,
          fontWeight: 700,
          cursor: 'default',
          userSelect: 'none',
          verticalAlign: 'middle',
        }}
      >
        ?
      </span>
      {visible && (
        <div style={{
          position: 'absolute',
          ...(below
            ? { top: '120%', bottom: undefined }
            : { bottom: '120%', top: undefined }),
          left: '50%',
          transform: 'translateX(-50%)',
          background: '#2a2a2a',
          border: '1px solid #555',
          borderRadius: 8,
          padding: '10px 14px',
          fontSize: 12,
          color: '#ccc',
          lineHeight: 1.6,
          width: 240,
          zIndex: 1000,
          boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
          pointerEvents: 'none',
          whiteSpace: 'normal',
        }}>
          {content}
        </div>
      )}
    </span>
  )
}
