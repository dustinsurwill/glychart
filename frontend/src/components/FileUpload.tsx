import { useState, useRef } from 'react'
import type { DragEvent } from 'react'
import axios from 'axios'
import type { UploadResponse } from '../types/api'

interface Props {
  onUpload: (resp: UploadResponse) => void
}

export function FileUpload({ onUpload }: Props) {
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = async (file: File) => {
    if (!file.name.endsWith('.zip')) {
      setError('Please select a .zip export from xDrip+')
      return
    }
    setError(null)
    setLoading(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const resp = await axios.post<UploadResponse>('/api/upload', form)
      onUpload(resp.data)
    } catch (e: any) {
      setError(e.response?.data?.detail ?? 'Upload failed')
    } finally {
      setLoading(false)
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  return (
    <div
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
      style={{
        border: `2px dashed ${dragging ? '#4a9eff' : '#555'}`,
        borderRadius: 12,
        padding: '48px 32px',
        textAlign: 'center',
        cursor: 'pointer',
        background: dragging ? '#4a9eff11' : 'transparent',
        transition: 'all 0.2s',
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".zip"
        style={{ display: 'none' }}
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }}
      />
      {loading ? (
        <p style={{ color: '#aaa' }}>Parsing export...</p>
      ) : (
        <>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📂</div>
          <p style={{ color: '#ccc', marginBottom: 8 }}>Drop your xDrip+ export ZIP here, or click to browse</p>
          <p style={{ color: '#666', fontSize: 13 }}>Accepts .zip files from xDrip+ database export</p>
        </>
      )}
      {error && <p style={{ color: '#e55', marginTop: 16, fontSize: 14 }}>{error}</p>}
    </div>
  )
}
