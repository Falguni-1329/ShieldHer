"""
Downloads NCRB (Crimes Against Women 2001-2021, 2022) and Dataful
state/metro crime datasets. These are usually distributed as CSV/XLSX
on data.gov.in / NCRB portal — this script wraps direct-download URLs
if available, or reads locally placed files if the portal requires
manual download (common for NCRB).
"""
import os
import requests

RAW_DATA_DIR = "risk_model/dataset/raw"

# Replace with actual direct-download links from data.gov.in / NCRB when available
NCRB_SOURCES = {
    "ncrb_crimes_against_women_2001_2021.csv": "https://data.gov.in/PLACEHOLDER_NCRB_2001_2021.csv",
    "ncrb_crimes_against_women_2022.csv": "https://data.gov.in/PLACEHOLDER_NCRB_2022.csv",
}


def fetch_ncrb_data(output_dir: str = RAW_DATA_DIR):
    os.makedirs(output_dir, exist_ok=True)

    for filename, url in NCRB_SOURCES.items():
        dest = os.path.join(output_dir, filename)
        try:
            response = requests.get(url, timeout=30)
            response.raise_for_status()
            with open(dest, "wb") as f:
                f.write(response.content)
            print(f"Downloaded {filename}")
        except Exception as e:
            print(f"Could not auto-download {filename}: {e}")
            print("NCRB portal may require manual download — place file in:", dest)


if __name__ == "__main__":
    fetch_ncrb_data()