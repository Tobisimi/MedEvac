import { Routes, Route, Navigate } from "react-router-dom";

import PatientHome from "./pages/patient/PatientHome";

import PatientLogin from "./pages/patient/PatientLogin";

import PatientRegister from "./pages/patient/PatientRegister";

import PatientProfile from "./pages/patient/PatientProfile";

import RiderLogin from "./pages/rider/RiderLogin";

import RiderHome from "./pages/rider/RiderHome";

import RiderActiveRide from "./pages/rider/RiderActiveRide";

import PatientRideTracking from "./pages/patient/PatientRideTracking";

import PatientAIAssistant from "./pages/patient/PatientAIAssistant";

import PatientRideHistory from "./pages/patient/PatientRideHistory";

import AdminLayout from "./pages/admin/AdminLayout";

import AdminOverview from "./pages/admin/AdminOverview";

import AdminRiders from "./pages/admin/AdminRiders";

import AdminRides from "./pages/admin/AdminRides";

import AdminHospitals from "./pages/admin/AdminHospitals";

import AdminAnalytics from "./pages/admin/AdminAnalytics";

import AdminLogin from "./pages/admin/AdminLogin";

import CallCenterDashboard from "./pages/callcenter/CallCenterDashboard";



function App() {

  return (

    <Routes>

      <Route path="/" element={<Navigate to="/patient/login" replace />} />



      {/* Patient routes (§4.1) */}

      <Route path="/patient/login" element={<PatientLogin />} />

      <Route path="/patient/register" element={<PatientRegister />} />

      <Route path="/patient" element={<PatientHome />} />

      <Route path="/patient/home" element={<Navigate to="/patient" replace />} />

      <Route path="/patient/profile" element={<PatientProfile />} />

      <Route

        path="/patient/ride-tracking/:rideId"

        element={<PatientRideTracking />}

      />

      <Route path="/patient/ai-assistant" element={<PatientAIAssistant />} />

      <Route path="/patient/history" element={<PatientRideHistory />} />

      <Route

        path="/patient/ride-history"

        element={<Navigate to="/patient/history" replace />}

      />



      {/* Rider routes (§5.1) */}

      <Route path="/rider/login" element={<RiderLogin />} />

      <Route path="/rider" element={<RiderHome />} />

      <Route path="/rider/home" element={<Navigate to="/rider" replace />} />

      <Route path="/rider/active-ride/:rideId" element={<RiderActiveRide />} />



      {/* Call center (§7) */}

      <Route path="/callcenter" element={<CallCenterDashboard />} />



      {/* Admin (§6.1) */}

      <Route path="/admin/login" element={<AdminLogin />} />

      <Route path="/admin" element={<AdminLayout />}>

        <Route index element={<AdminOverview />} />

        <Route path="rides" element={<AdminRides />} />

        <Route path="riders" element={<AdminRiders />} />

        <Route path="hospitals" element={<AdminHospitals />} />

        <Route path="analytics" element={<AdminAnalytics />} />

      </Route>

    </Routes>

  );

}



export default App;

