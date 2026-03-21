from fastapi import APIRouter

from core.glucose_metrics import compute_full_metrics

from . import get_session

router = APIRouter()


@router.get('/metrics')
async def get_metrics(session_id: str, days: int = 90):
    export = get_session(session_id)
    return compute_full_metrics(export.bg, days=days)
