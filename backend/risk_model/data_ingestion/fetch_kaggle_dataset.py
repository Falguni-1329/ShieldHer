
#Fetches crime datasets from Kaggle for the DBSCAN clustering demo
#Chicago/LA crime data — used only to demonstrate hotspot technique,
#since India crime data is state-level only, not lat/long)
#Setup: pip install kaggle --break-system-packages
#       place kaggle.json (API token) in ~/.kaggle/

import os
# pyrefly: ignore [missing-import]
import kaggle

RAW_DATA_DIR = "risk_model/dataset/raw"

# Example: Chicago Crime dataset — swap for your chosen Kaggle dataset slug
KAGGLE_DATASET = "chicago/chicago-crime"

def fetch_kaggle_dataset(dataset_slug: str = KAGGLE_DATASET, output_dir: str = RAW_DATA_DIR):
    os.makedirs(output_dir, exist_ok=True)
    kaggle.api.authenticate()
    kaggle.api.dataset_download_files(dataset_slug, path=output_dir, unzip=True)
    print(f"Downloaded '{dataset_slug}' to {output_dir}")


if __name__ == "__main__":
    fetch_kaggle_dataset()