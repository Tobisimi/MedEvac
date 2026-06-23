import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import PatientHome from "./pages/patient/PatientHome";
import PatientLogin from "./pages/patient/PatientLogin";
import PatientRegister from "./pages/patient/PatientRegister";
import RiderLogin from "./pages/rider/RiderLogin";
import RiderHome from "./pages/rider/RiderHome";
import RiderActiveRide from "./pages/rider/RiderActiveRide";
import PatientRideTracking from "./pages/patient/PatientRideTracking";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/patient/home" />} />
      <Route path="/patient/login" element={<PatientLogin />} />
      <Route path="/patient/register" element={<PatientRegister />} />
      <Route path="/patient/home" element={<PatientHome />} />
      <Route path="/rider/login" element={<RiderLogin />} />
      <Route path="/rider/home" element={<RiderHome />} />
      <Route path="/rider/active-ride/:rideId" element={<RiderActiveRide />} />
      <Route
        path="/patient/ride-tracking/:rideId"
        element={<PatientRideTracking />}
      />
    </Routes>
  );
}

export default App;
