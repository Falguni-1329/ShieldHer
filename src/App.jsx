import { BrowserRouter, Routes, Route } from "react-router-dom";
import SplashScreen from "./screens/SplashScreen.jsx";
import HomeScreen from "./screens/HomeScreen.jsx";
import ContactsScreen from "./screens/ContactsScreen.jsx";
import HelperScreen from "./screens/HelperScreen.jsx";
import HistoryScreen from "./screens/HistoryScreen.jsx";
import RiskMapScreen from "./screens/RiskMapScreen.jsx";

// Top-level route table. Matches the 6 UI screens from the original
// app/ui/ (Android) module, now as PWA routes instead of Activities/Fragments.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SplashScreen />} />
        <Route path="/home" element={<HomeScreen />} />
        <Route path="/contacts" element={<ContactsScreen />} />
        <Route path="/helpers" element={<HelperScreen />} />
        <Route path="/history" element={<HistoryScreen />} />
        <Route path="/riskmap" element={<RiskMapScreen />} />
      </Routes>
    </BrowserRouter>
  );
}
