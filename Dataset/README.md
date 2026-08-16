# Dataset sourcing

All files here are training/reference data for `backend/risk_model`,
`backend/audio_model`, and `backend/motion_model`. Per the project's golden
rule, real crime data is never fabricated — see the intern briefing's
Section 6 sourcing table for provenance (NCRB, Kaggle, self-generated).

⚠️ `Sample_Chicago_Crime_DBSCAN_Cleaned.csv` is non-Indian reference data used
only for prototyping the DBSCAN clustering approach — do not use it in the
production risk model, which must train exclusively on Indian (NCRB) data.

CSVs are gitignored by default (see root `.gitignore`) — this README
documents what should be present locally / pulled from cloud storage.
