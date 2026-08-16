import asyncio
from playwright.async_api import async_playwright
import os

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page(viewport={"width": 430, "height": 932}) # iPhone Pro viewport
        await page.goto("http://localhost:8080/")
        await page.wait_for_timeout(1000)
        
        # Navigate to Full-Screen Live GPS Map screen directly
        await page.evaluate("switchScreen('screen-fullscreen-map')")
        await page.wait_for_timeout(1500)
        
        output_dir = r"C:\Users\Asus\.gemini\antigravity-ide\brain\61548ad3-22d8-429e-9c5d-ce33a48eff6e"
        output_path = os.path.join(output_dir, "track_me_fullscreen_live_map_snapshot.png")
        await page.screenshot(path=output_path, full_page=False)
        print(f"SNAPSHOT_SUCCESS: {output_path}")
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
