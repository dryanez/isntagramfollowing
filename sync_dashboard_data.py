import csv
import json
from pathlib import Path
from datetime import datetime

# Paths
BASE_DIR = Path(__file__).parent
CSV_PATH = BASE_DIR.parent / "ig app" / "instagram_warm_leads.csv"
OUTPUT_JSON = BASE_DIR / "src" / "data.json"

def sync_data():
    if not CSV_PATH.exists():
        print(f"❌ CSV not found at {CSV_PATH}")
        return

    leads_by_date = {}

    with open(CSV_PATH, mode='r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        for row in reader:
            raw_date = row.get('date_scraped', '')
            if not raw_date: continue
            
            # Extract date (YYYY-MM-DD)
            try:
                date_obj = datetime.strptime(raw_date, "%Y-%m-%d %H:%M:%S")
                date_key = date_obj.strftime("%Y-%m-%d")
            except:
                date_key = raw_date.split(' ')[0]

            if date_key not in leads_by_date:
                leads_by_date[date_key] = []
            
            leads_by_date[date_key].append({
                "username": row['username'],
                "source": row['source'],
                "link": row['profile_link'],
                "status": row['status'],
                "timestamp": raw_date
            })

    # Sort dates descending
    sorted_dates = sorted(leads_by_date.keys(), reverse=True)
    
    final_data = {
        "last_updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "total_leads": sum(len(v) for v in leads_by_date.values()),
        "daily_stats": [
            {
                "date": d,
                "count": len(leads_by_date[d]),
                "leads": leads_by_date[d]
            } for d in sorted_dates
        ]
    }

    with open(OUTPUT_JSON, 'w', encoding='utf-8') as f:
        json.dump(final_data, f, indent=2)

    print(f"✅ Sync complete! Generated {OUTPUT_JSON}")

if __name__ == "__main__":
    sync_data()
