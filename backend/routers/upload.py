import io
import uuid

from fastapi import APIRouter, HTTPException, UploadFile

import main
from core.parser import parse_export

router = APIRouter()


@router.post('/upload')
async def upload_export(file: UploadFile):
    if not (file.filename or '').endswith('.zip'):
        raise HTTPException(400, 'File must be a .zip export from xDrip+')

    contents = await file.read()
    try:
        export = parse_export(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(422, f'Failed to parse export: {e}')

    session_id = str(uuid.uuid4())
    main.SESSION_STORE[session_id] = export

    return {
        'session_id': session_id,
        'date_range': [export.date_range[0].isoformat(), export.date_range[1].isoformat()],
        'reading_count': export.reading_count,
    }
