from fastapi import HTTPException

import main


def get_session(session_id: str):
    export = main.SESSION_STORE.get(session_id)
    if export is None:
        raise HTTPException(404, 'Session not found — please re-upload your export file')
    return export
