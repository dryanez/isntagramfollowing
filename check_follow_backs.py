"""
Instagram Follow-Back Checker
Loads followed leads from CSV and checks if they have followed back.
Updates the 'followed_back' column in the CSV.
"""

import asyncio
import csv
import os
import random
from pathlib import Path
from playwright.async_api import async_playwright

# ─── Config ─────────────────────────────────────────────────────────────────────
IG_EMAIL    = "felipe@autodirecto.cl"
IG_PASSWORD = "Comoestas01@"

INPUT_CSV = Path(__file__).parent / "instagram_warm_leads.csv"
SESSION_DIR = Path(__file__).parent / "ig_follower_session"
HEADLESS = os.getenv("HEADLESS", "false").lower() == "true"

# ─── Helpers ────────────────────────────────────────────────────────────────────
async def human_delay(min_sec=2, max_sec=6):
    delay = random.uniform(min_sec, max_sec)
    await asyncio.sleep(delay)

def read_leads():
    if not INPUT_CSV.exists():
        print("❌ CSV not found.")
        return []
    leads = []
    with open(INPUT_CSV, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            leads.append(row)
    return leads

def save_leads(leads):
    if not leads: return
    fieldnames = list(leads[0].keys())
    if 'followed_back' not in fieldnames:
        fieldnames.append('followed_back')
    if 'status' not in fieldnames:
        fieldnames.append('status')
        
    with open(INPUT_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(leads)

# ─── Checker ────────────────────────────────────────────────────────────────────
async def check_follow_back(page, username, profile_url):
    print(f"🔍 Checking @{username}...")
    try:
        await page.goto(profile_url, wait_until="domcontentloaded")
        await human_delay(3, 5)
        
        # Instagram shows "Te sigue" or "Follows you" on the profile if they follow you
        content = await page.content()
        # Look for the "Follows you" badge text
        found = "Te sigue" in content or "Follows you" in content
        
        if found:
            print(f"  ✨ @{username} FOLLOWS YOU BACK!")
            return "Yes"
        else:
            print(f"  ❄️ @{username} does not follow you back yet.")
            return "No"
    except Exception as e:
        print(f"  ❌ Error checking @{username}: {e}")
        return "Error"

async def main():
    print("🕵️ Instagram Follow-Back Checker Starting...")
    leads = read_leads()
    if not leads: return

    # Filter for leads that are 'Followed' or 'Requested'
    followed_leads = [l for l in leads if l.get('status') in ['Followed', 'Requested']]
    print(f"📊 Found {len(followed_leads)} accounts to check.")

    if not followed_leads:
        print("✅ No followed leads to check yet.")
        return

    async with async_playwright() as p:
        context = await p.chromium.launch_persistent_context(
            user_data_dir=str(SESSION_DIR),
            headless=HEADLESS,
            channel="chromium",
            args=["--disable-blink-features=AutomationControlled"]
        )
        page = context.pages[0] if context.pages else await context.new_page()

        # Simple login check/goto home
        await page.goto("https://www.instagram.com/", wait_until="domcontentloaded")
        await human_delay(3, 5)

        for i, lead in enumerate(leads):
            if lead.get('status') in ['Followed', 'Requested']:
                res = await check_follow_back(page, lead['username'], lead['profile_link'])
                leads[i]['followed_back'] = res
                save_leads(leads) # Save incrementally
                await human_delay(4, 8) # Safety delay

        print("\n🏁 Follow-back check finished!")
        await context.close()

if __name__ == "__main__":
    asyncio.run(main())
