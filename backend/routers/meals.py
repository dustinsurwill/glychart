from fastapi import APIRouter

from core.meal_analysis import compute_meal_summary, match_meals

from . import get_session

router = APIRouter()


@router.get('/meals')
async def get_meals(session_id: str, days: int = 90):
    export = get_session(session_id)
    meals_df = match_meals(export.bg, export.treatments, days=days)
    return compute_meal_summary(meals_df)
