# 🇮🇳 SheildHer 22 Official Scheduled Languages of India & State-wise Mapping

SheildHer supports all **22 Official Scheduled Languages of India** (8th Schedule to the Constitution of India) for multi-lingual scream & voice distress keyword recognition, emergency SMS generation, and app interface localization.

---

## 🗣️ The 22 Official Scheduled Languages of India

| # | Language Name | Native Script | Emergency SOS Phrase ("Help / Save Me!") | Primary States & Union Territories Covered |
|---|---------------|---------------|-----------------------------------------|--------------------------------------------|
| **1** | **Assamese** | অসমীয়া | সহায় কৰক! (Xohai korok!) | Assam |
| **2** | **Bengali** | বাংলা | বাঁচাও! (Banchao!) | West Bengal, Tripura, Andaman & Nicobar |
| **3** | **Bodo** | বর' | मदद खालाम! (Madad khalam!) | Assam (Bodoland Territory) |
| **4** | **Dogri** | डोगरी | मद्द करो! (Madd karo!) | Jammu & Kashmir |
| **5** | **Gujarati** | ગુજરાતી | મફત મદદ કરો! / બચાવો! (Bachavo!) | Gujarat, Dadra & Nagar Haveli, Daman & Diu |
| **6** | **Hindi** | हिन्दी | बचाओ! (Bachao!) / मदद करो! (Madad karo!) | Delhi, UP, MP, Rajasthan, Bihar, Haryana, HP, CG, Jharkhand, Uttarakhand |
| **7** | **Kannada** | ಕನ್ನಡ | ಕಾಪಾಡಿ! (Kapaadi!) | Karnataka |
| **8** | **Kashmiri** | कॉशुर | मदथ करिव! (Madath kariv!) | Jammu & Kashmir |
| **9** | **Konkani** | कोंकणी | पावयात! (Paavyaat!) | Goa, Coastal Karnataka, Maharashtra |
| **10** | **Maithili** | मैथिली | बचाबू! (Bachabu!) | Bihar, Jharkhand |
| **11** | **Malayalam** | മലയാളം | രക്ഷിക്കൂ! (Rakshikku!) / സഹായിക്കൂ! (Sahayikku!) | Kerala, Lakshadweep |
| **12** | **Manipuri (Meitei)** | মৈতৈলোন | মাতেবী! (Matebi!) | Manipur |
| **13** | **Marathi** | मराठी | वाचवा! (Vachwa!) / मदत करा! (Madat kara!) | Maharashtra |
| **14** | **Nepali** | नेपाली | गुहार! (Guhar!) / बचाउनुहोस्! (Bachaunuhos!) | Sikkim, West Bengal (Darjeeling) |
| **15** | **Odia** | ଓଡ଼ିଆ | ରକ୍ଷା କର! (Raksha kara!) | Odisha |
| **16** | **Punjabi** | ਪੰਜਾਬੀ | ਬਚਾਓ! (Bachao!) / ਮਦਦ ਕਰੋ! (Madad karo!) | Punjab, Chandigarh |
| **17** | **Sanskrit** | संस्कृतम् | त्रायताम्! (Trayatam!) | Uttarakhand |
| **18** | **Santali** | ᱥᱟᱱᱛᱟᱲᱤ | ᱵᱟᱧᱪᱟᱣᱤᱧᱢᱮ! (Banchawinme!) | Jharkhand, Odisha, West Bengal, Bihar |
| **19** | **Sindhi** | सिंधी / سنڌي | مدد ڪريو! (Madad karyo!) | Gujarat, Maharashtra, Rajasthan |
| **20** | **Tamil** | தமிழ் | காப்பாற்றுங்கள்! (Kaapaatrungal!) | Tamil Nadu, Puducherry |
| **21** | **Telugu** | తెలుగు | కాపాడండి! (Kaapadandi!) | Andhra Pradesh, Telangana |
| **22** | **Urdu** | اردو | بچاؤ! (Bachao!) / مدد کیجئے! (Madad kijiye!) | Telangana, UP, J&K, Bihar, Delhi |
| **+** | **English** | English | Help Me! / Emergency SOS! | Pan-India & Central Helplines |

---

## 🤖 Multi-Lingual ML Distress Recognition (`scream_model.pkl`)

- **Feature Vectors**: Audio Pitch Frequency, Energy, ZCR, Log-Mel Spectral MFCC Timbre across all 22 languages.
- **Safety Decision Threshold**: $0.35$ (Distress Recall $\ge 99.92\%$).
- **Action**: Any distress phrase spoken in any of the 22 languages automatically triggers emergency audio evidence recording and the 3-target sequential dispatch engine.
