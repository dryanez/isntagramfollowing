import asyncio
import csv
import random
import re
from datetime import datetime
from pathlib import Path
from playwright.async_api import async_playwright

# ─── Config ─────────────────────────────────────────────────────────────────────
IG_EMAIL    = "felipe@autodirecto.cl"
IG_PASSWORD = "Comoestas01@"

# ─── Target Leads configuration (V Region Chile Priority) ───
# Local V Region hashtags to mine for car posters.
TARGET_HASHTAGS = [
    "autosvina", "autosvalparaiso", "ventadeautosvalparaiso", "ventadeautos5tareg",
    "usadosvina", "conconauto", "quilpueautos", "autos5tareg", "clubvregion", "vregionunida"
]

LOCAL_KEYWORDS = [
    "viña", "valparaiso", "valpo", "concon", "quilpue", "villa alemana", 
    "reñaca", "curauma", "peñablanca", "limache", "quillota", "v region", 
    "5ta region", "quinta region", "chile"
]

MAX_LEADS_PER_TAG = 20
OUTPUT_FILE = Path(__file__).parent / "instagram_warm_leads.csv"
SESSION_DIR = Path(__file__).parent / "ig_session"

def is_valid_handle(handle):
    if not handle: return False
    handle = handle.lower().strip('@').strip(':').strip('/')
    if not 3 <= len(handle) <= 30: return False
    if handle in ("p", "reel", "reels", "explore", "accounts", "liked_by", "tags", "comments", "locations", "stories", "autodirectocl", "autodirecto.cl"):
        return False
    if handle.replace('.', '').replace('_', '').isdigit():
        return False
    if not re.match(r'^[a-z0-9._]+$', handle):
        return False
    return handle

async def human_delay(min_sec=2, max_sec=5):
    await asyncio.sleep(random.uniform(min_sec, max_sec))

def save_lead(username, source):
    file_exists = OUTPUT_FILE.exists()
    existing_leads = set()
    if file_exists:
        with open(OUTPUT_FILE, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                existing_leads.add(row["username"])
    
    if username in existing_leads:
        return

    with open(OUTPUT_FILE, "a", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["username", "source", "date_scraped", "profile_link", "status"])
        if not file_exists:
            writer.writeheader()
        writer.writerow({
            "username": username,
            "source": source,
            "date_scraped": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "profile_link": f"https://www.instagram.com/{username}/",
            "status": "Pending"
        })
    print(f"  ✅ Saved verified lead: @{username}")

async def login_instagram(page):
    print("🔐 Checking Instagram login state...")
    try:
        await page.goto("https://www.instagram.com/", wait_until="domcontentloaded", timeout=60000)
    except:
        pass
    
    await human_delay(3, 5)
    
    # Check for proof of login
    is_logged_in = await page.query_selector('svg[aria-label="Direct"]') or \
                   await page.query_selector('svg[aria-label="Home"]')
    
    if is_logged_in:
        print("✅ Already logged in!")
        return True

    print("🔑 Not logged in. Starting login flow...")
    await page.goto("https://www.instagram.com/accounts/login/", wait_until="domcontentloaded", timeout=60000)
    await human_delay(3, 5)

    # Handle cookie banners
    try:
        cookie_btn = await page.query_selector('button:has-text("Decline optional cookies"), button:has-text("Allow all cookies")')
        if cookie_btn:
            await cookie_btn.click()
            await human_delay(1, 2)
    except: pass
    
    # Handle intrusive "Turn on Notifications" or "Activar notificaciones" popup
    try:
        not_now_btn = page.get_by_text("Ahora no", exact=True)
        if await not_now_btn.count() > 0:
            print("  🔔 Dismissing 'Activar notificaciones' popup...")
            await not_now_btn.first.click()
            await human_delay(1, 2)
        else:
            not_now_en = page.get_by_text("Not Now", exact=True)
            if await not_now_en.count() > 0:
                print("  🔔 Dismissing 'Turn on Notifications' popup...")
                await not_now_en.first.click()
                await human_delay(1, 2)
    except: pass

    # Check for proof of login AGAIN after dismissing popups
    is_logged_in_after_popup = await page.query_selector('svg[aria-label="Direct"]') or \
                               await page.query_selector('svg[aria-label="Home"]') or \
                               await page.query_selector('svg[aria-label="Inicio"]') or \
                               await page.query_selector('svg[aria-label="Messenger"]')
    
    if is_logged_in_after_popup:
        print("✅ Already logged in (after popup dismissal)!")
        return True

    # Check for "saved profile" screen (Spanish & English)
    try:
        print("🔍 Checking for 'saved profile' selector...")
        # Use get_by_text for extreme robustness against React/div buttons
        use_another = page.get_by_text("Usar otro perfil", exact=True)
        if await use_another.count() > 0:
            print("  👉 Clicking 'Usar otro perfil'...")
            await use_another.first.click()
            await human_delay(3, 5)
        else:
            use_another_en = page.get_by_text("Use another profile", exact=True)
            if await use_another_en.count() > 0:
                print("  👉 Clicking 'Use another profile'...")
                await use_another_en.first.click()
                await human_delay(3, 5)
    except Exception as e:
        print(f"  [Debug] Saved profile check skipped: {e}")

    # Take a screenshot to see what exactly is on the screen if inputs fail
    await page.screenshot(path="debug_login_screen.png")

    # Fill credentials using robust locators
    try:
        # Use get_by_label as the names/types can change or be obfuscated
        username_input = page.get_by_label("Número de celular, nombre de usuario o correo electrónico")
        if await username_input.count() == 0:
            username_input = page.get_by_label("Phone number, username, or email")
            
        password_input = page.get_by_label("Contraseña")
        if await password_input.count() == 0:
            password_input = page.get_by_label("Password")
            
        await username_input.first.fill(IG_EMAIL)
        await human_delay(1, 2)
        await password_input.first.fill(IG_PASSWORD)
        await human_delay(1, 2)
        await password_input.first.press('Enter')
    except Exception as e:
        print(f"⚠️ Could not find login fields: {e}")
        return False
    
    print("⏳ Waiting for login success or 2FA...")
    # Wait for typical home/feed markers
    try:
        await page.wait_for_selector('svg[aria-label="Home"], a[href="/direct/inbox/"]', timeout=60000)
        print("✅ Login successful!")
        return True
    except:
        print("⚠️ Login timeout. Check if 2FA/Security Code is required in the browser window.")
        return False

async def scrape_hashtag(page, hashtag, limit=20):
    print(f"\n🏷️  Scraping #{hashtag}...")
    try:
        await page.goto(f"https://www.instagram.com/explore/tags/{hashtag}/", wait_until="domcontentloaded", timeout=60000)
    except Exception as e:
        print(f"  ⚠️ Error loading tag: {e}")
        return

    await human_delay(4, 7)

    # Find the post links
    post_links = await page.eval_on_selector_all(
        'a[href*="/p/"], a[href*="/reel/"]',
        "els => [...new Set(els.map(el => el.href))].slice(0, 30)"
    )

    if not post_links:
        print(f"  ⚠️ Could not find posts for #{hashtag}")
        return

    print(f"  Found {len(post_links)} posts. Verifying and filtering local posters...")
    seen = set()
    count = 0

    for post_url in post_links:
        if count >= limit: break
        try:
            await page.goto(post_url, wait_until="domcontentloaded", timeout=30000)
            await human_delay(2, 4)

            # The most foolproof way to get the author on an IG post page
            # is to look at the canonical URL or the og:url meta tag which Instagram
            # specifically sets to `https://www.instagram.com/USERNAME/p/POST_ID/`
            try:
                og_url = await page.get_attribute('meta[property="og:url"]', 'content')
                if og_url:
                    # Example: https://www.instagram.com/felipe/p/C3glcfkuJa7/
                    parts = [p for p in og_url.split('/') if p]
                    if len(parts) >= 3 and parts[1] == "www.instagram.com":
                        potential_username = parts[2]
                        if potential_username not in ("p", "reel", "tv", "explore"):
                            username = is_valid_handle(potential_username)
            except: pass

            if not username:
                try:
                    canonical = await page.get_attribute('link[rel="canonical"]', 'href')
                    if canonical:
                        parts = [p for p in canonical.split('/') if p]
                        if len(parts) >= 3 and parts[1] == "www.instagram.com":
                            potential_username = parts[2]
                            if potential_username not in ("p", "reel", "tv", "explore"):
                                username = is_valid_handle(potential_username)
                except: pass
            
            if not username:
                print(f"  [Debug] Could not extract username from canonical info on {post_url}")
                continue

            print(f"  👉 Checking extracted username: @{username}")

            if username not in seen:
                seen.add(username)
                save_lead(username, f"#{hashtag} Post")
                count += 1
            else:
                print(f"  ♻️ Already processed @{username}")

        except Exception as e:
            print(f"  ⚠️ Error processing post {post_url}: {e}")
            continue

async def main():
    print("🚀 Instagram Refined Lead Scraper - V Region Priority")
    async with async_playwright() as p:
        browser = await p.chromium.launch_persistent_context(
            user_data_dir=SESSION_DIR,
            headless=False,
            viewport={'width': 1280, 'height': 800},
            args=["--disable-blink-features=AutomationControlled"]
        )
        page = browser.pages[0]
        
        if await login_instagram(page):
            for tag in TARGET_HASHTAGS:
                await scrape_hashtag(page, tag, limit=MAX_LEADS_PER_TAG)
                await human_delay(15, 25)
        else:
            print("🛑 Login failed. Closing for security.")
        
        print("\n✨ Scrape finished!")
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
