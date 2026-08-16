"""
Cleans and merges raw Kaggle + NCRB crime datasets into a single
standardized schema: [state, district, city, crime_type, year,
count, latitude, longitude, source].

Processes in chunks to avoid loading large files fully into memory.
"""
import pandas as pd

RAW_DIR = "risk_model/dataset/raw"
PROCESSED_DIR = "risk_model/dataset/processed"
CHUNK_SIZE = 50_000


def clean_kaggle_data(path: str) -> pd.DataFrame:
    chunks = []
    for chunk in pd.read_csv(path, chunksize=CHUNK_SIZE):
        chunk = chunk.rename(columns=str.lower)
        chunk = chunk[["primary type", "latitude", "longitude", "date"]].dropna()
        chunk["source"] = "kaggle_demo"
        chunk["crime_type"] = chunk["primary type"]
        chunk["year"] = pd.to_datetime(chunk["date"], errors="coerce").dt.year
        chunks.append(chunk[["crime_type", "latitude", "longitude", "year", "source"]])
    return pd.concat(chunks, ignore_index=True)


def clean_ncrb_data(path: str) -> pd.DataFrame:
    df = pd.read_csv(path)
    df.columns = df.columns.str.lower().str.strip()
    df["source"] = "ncrb"
    # NCRB is state-level only — no lat/long; geocode_locations.py fills this in
    df["latitude"] = None
    df["longitude"] = None
    return df


def merge_datasets(kaggle_df: pd.DataFrame, ncrb_df: pd.DataFrame) -> pd.DataFrame:
    merged = pd.concat([kaggle_df, ncrb_df], ignore_index=True, sort=False)
    merged = merged.drop_duplicates()
    return merged


def run():
    kaggle_df = clean_kaggle_data(f"{RAW_DIR}/kaggle_crime_data.csv")
    ncrb_df = clean_ncrb_data(f"{RAW_DIR}/ncrb_crime_data.csv")
    merged = merge_datasets(kaggle_df, ncrb_df)

    merged.to_csv(f"{PROCESSED_DIR}/crime_data.csv", index=False)
    print(f"Merged dataset saved: {len(merged)} rows -> {PROCESSED_DIR}/crime_data.csv")


if __name__ == "__main__":
    run()