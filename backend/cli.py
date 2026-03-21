#!/usr/bin/env python3
"""
Usage: python cli.py <export.zip> [--days 90] [--json] [--settings '...json...']
"""

import argparse
import json
from pathlib import Path

from core.glucose_metrics import compute_full_metrics
from core.meal_analysis import compute_meal_summary, match_meals
from core.models import PumpSettings
from core.parser import parse_export
from core.settings_checker import run_settings_check


def main():
    parser = argparse.ArgumentParser(description='Glychart CLI — xDrip+ export analyzer')
    parser.add_argument('export', type=Path)
    parser.add_argument('--days', type=int, default=90)
    parser.add_argument('--json', action='store_true', help='Output as JSON')
    parser.add_argument('--settings', type=str, help='Pump settings as JSON string')
    args = parser.parse_args()

    export = parse_export(args.export)
    metrics = compute_full_metrics(export.bg, days=args.days)
    meals_df = match_meals(export.bg, export.treatments, days=args.days)
    meal_summary = compute_meal_summary(meals_df)

    if args.settings:
        settings_dict = json.loads(args.settings)
        pump_settings = PumpSettings(**settings_dict)
        flags = run_settings_check(pump_settings, bg_df=export.bg, meals_df=meals_df)
        flags_data = [f.model_dump() for f in flags]
    else:
        flags_data = None

    if args.json:
        output = {**metrics, 'meals': meal_summary}
        if flags_data is not None:
            output['flags'] = flags_data
        print(json.dumps(output, default=str, indent=2))
    else:
        print(f'Period: last {args.days} days')
        print(f'Mean BG:  {metrics["mean_bg"]:.0f} mg/dL')
        print(f'GMI:      {metrics["gmi"]:.1f}%')
        print(f'TIR:      {metrics["tir_pct"]:.1f}%')
        print(f'TAR >180: {metrics["tar_gt180_pct"]:.1f}%')
        print(f'TBR <70:  {metrics["tbr_lt70_pct"]:.1f}%')
        print()
        print(f'Meals analyzed: {meal_summary["meal_count"]}')
        if meal_summary['meal_count'] > 0:
            print(f'Mean excursion: +{meal_summary["mean_excursion"]:.0f} mg/dL')
            print(f'Mean bolus delay (after finishing meal): {meal_summary["mean_bolus_delay_min"]:.0f} min')

        if flags_data:
            print()
            print('=== Settings Flags ===')
            for flag in flags_data:
                icon = {'action': '❌', 'warning': '⚠️', 'info': 'ℹ️'}.get(flag['severity'], '?')
                print(f'\n{icon} [{flag["severity"].upper()}] {flag["title"]}')
                print(f'   {flag["detail"]}')
                if flag.get('formula'):
                    print(f'   Formula: {flag["formula"]}')
                if flag.get('suggestion'):
                    print(f'   Suggestion: {flag["suggestion"]}')


if __name__ == '__main__':
    main()
