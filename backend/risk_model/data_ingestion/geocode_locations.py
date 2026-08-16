"""
Adds approximate lat/long to NCRB rows (state/district level only)
using a static state-centroid lookup, since NCRB has no coordinates.
For production accuracy, swap in a geocoding API (e.g. Google Geocoding).
"""
import pandas as pd

# Approximate state centroids (India) — extend with district-level as needed
STATE_CENTROIDS = {
    "gujarat": (22.2587, 71.1924),
    "maharashtra": (19.7515, 75.7139),
    "delhi": (28.7041, 77.1025),
    "uttar pradesh": (26.8467, 80.9462),
    "west bengal": (22.9868, 87.8550),
    "tamil nadu": (11.1271, 78.6569),
    "karnataka": (15.3173, 75.7139),
    "rajasthan": (27.0238, 74.2179),
    # Add remaining states/UTs as needed
}


def geocode_dataframe(df: pd.DataFrame, state_col: str = "state") -> pd.DataFrame:
    def lookup(state_name):
        if pd.isna(state_name):
            return (None, None)
        key = str(state_name).strip().lower()
        return STATE_CENTROIDS.get(key, (None, None))

    coords = df[state_col].apply(lookup)
    df["latitude"] = coords.apply(lambda c: c[0])
    df["longitude"] = coords.apply(lambda c: c[1])
    return df


if __name__ == "__main__":
    path = "risk_model/dataset/raw/ncrb_crime_data.csv"
    df = pd.read_csv(path)
    df.columns = df.columns.str.lower().str.strip()
    df = geocode_dataframe(df)
    df.to_csv(path, index=False)
    print("Geocoding complete — state centroids added.")