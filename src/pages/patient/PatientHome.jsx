import { useState } from "react";
import EmergencyButton from "../../components/EmergencyButton";
import AIAssistant from "../../components/AIAssistant";

export default function PatientHome() {
  // Mock patient name – later from auth
  const patientName = "Chioma";

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-red-600 text-white p-4">
        <h1 className="text-xl font-bold">Welcome, {patientName}</h1>
        <p className="text-sm opacity-90">MedEvac is ready to help</p>
      </div>

      {/* Main content */}
      <div className="p-4">
        {/* The emergency button – full width, red, huge */}
        <EmergencyButton />

        {/* Nearest hospitals section */}
        <div className="mt-8">
          <h2 className="font-semibold text-gray-800 mb-3">
            Nearest Hospitals
          </h2>
          <div className="space-y-3">
            <HospitalCard
              name="General Hospital Lagos"
              distance="1.2 km"
              eta="4 min"
            />
            <HospitalCard
              name="St. Mary's Medical Center"
              distance="2.5 km"
              eta="8 min"
            />
            <HospitalCard
              name="Lagos University Teaching Hospital"
              distance="3.1 km"
              eta="10 min"
            />
          </div>
        </div>
      </div>

      {/* Bottom navigation (spec 4.3) */}
      <div className="fixed bottom-0 w-full bg-white border-t flex justify-around p-3">
        <NavItem icon="🏠" label="Home" active />
        <NavItem icon="🤖" label="AI Assistant" />
        <NavItem icon="📋" label="Ride History" />
        <NavItem icon="👤" label="Profile" />
      </div>

      {/* AI Assistant drawer – will be expanded later */}
      <AIAssistant />
    </div>
  );
}

// Helper components
function HospitalCard({ name, distance, eta }) {
  return (
    <div className="bg-white p-3 rounded-lg shadow-sm border border-gray-100">
      <div className="font-medium text-gray-800">{name}</div>
      <div className="text-sm text-gray-500 flex gap-4 mt-1">
        <span>📍 {distance}</span>
        <span>⏱️ {eta}</span>
      </div>
    </div>
  );
}

function NavItem({ icon, label, active }) {
  return (
    <button
      className={`flex flex-col items-center ${active ? "text-red-600" : "text-gray-500"}`}
    >
      <span className="text-xl">{icon}</span>
      <span className="text-xs mt-1">{label}</span>
    </button>
  );
}
