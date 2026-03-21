from fastapi import APIRouter

import main
from core.meal_analysis import match_meals
from core.models import SettingsCheckRequest, SettingsReport
from core.settings_checker import run_settings_check

router = APIRouter()


@router.post('/settings/check')
async def check_settings(body: SettingsCheckRequest) -> SettingsReport:
    bg_df = None
    meals_df = None

    if body.session_id:
        export = main.SESSION_STORE.get(body.session_id)
        if export is not None:
            bg_df = export.bg
            meals_df = match_meals(export.bg, export.treatments, days=body.days)

    flags = run_settings_check(body.settings, bg_df=bg_df, meals_df=meals_df)
    return SettingsReport(flags=flags, settings_received=body.settings)
