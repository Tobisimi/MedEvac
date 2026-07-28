# MedEvac

MedEvac is a community emergency mobility platform that helps patients reach the nearest hospital quickly by dispatching verified local riders during medical emergencies.

The product is built as a single React Progressive Web App with four interfaces:

- Patient PWA
- Rider PWA
- Admin dashboard
- Call center dashboard

## Overview

In many underserved communities, conventional ambulance systems are slow, expensive, or unavailable. MedEvac is designed around a more realistic local emergency network: vetted tricycle riders, live location sharing, fast dispatch, and clear operational oversight.

The platform supports:

- one-tap emergency requests
- rider dispatch and status tracking
- live patient-rider chat
- hospital assignment
- admin supervision and rider management
- manual dispatch from a call center workflow

## Core Features

### Patient

- Register and log in
- Update medical profile, blood group, and known conditions
- Save emergency contact details
- Trigger an emergency request with GPS capture
- Add a landmark note for pickup
- Track assigned rider on a live map
- Chat with the rider during the trip
- Report a wrong rider for safety
- View ride history
- Access an AI first-aid assistant UI

### Rider

- Log in with verified rider account
- Toggle on-duty / off-duty status
- Share live GPS while on duty
- Receive incoming emergency requests
- Accept or reject requests with reason tracking
- Navigate active rides through pickup and drop-off states
- Chat with patients

### Admin

- View live operations overview
- Monitor rides and uncovered zones
- Review alerts, including wrong-rider reports
- Approve, warn, suspend, and assign riders
- Register and review hospitals
- Export ride analytics

### Call Center

- Create emergency rides manually for callers
- Select dispatch zone
- Monitor live rides
- Escalate issues when no riders are available

## Tech Stack

- React 19
- Vite
- Tailwind CSS
- React Router
- Supabase Auth, PostgreSQL, and Realtime
- Google Maps JavaScript API
- Google Places API / OpenStreetMap fallback for nearby hospitals
- Vercel for deployment

## Project Structure

```text
src/
  components/        reusable UI, cards, and layout pieces
  context/           shared React context such as toasts
  lib/               Supabase, geo, AI, dispatch, and utility logic
  pages/
    patient/         patient-facing routes
    rider/           rider-facing routes
    admin/           admin dashboard routes
    callcenter/      operator workflow
api/                 Vercel serverless endpoints
supabase/
  functions/         Supabase Edge Functions
public/              PWA assets
```

## Routes

| Surface | Route |
|---|---|
| Patient login | `/patient/login` |
| Patient home | `/patient` |
| Patient profile | `/patient/profile` |
| Patient ride tracking | `/patient/ride-tracking/:rideId` |
| Patient history | `/patient/history` |
| Patient AI assistant | `/patient/ai-assistant` |
| Rider login | `/rider/login` |
| Rider home | `/rider` |
| Rider active ride | `/rider/active-ride/:rideId` |
| Admin login | `/admin/login` |
| Admin dashboard | `/admin` |
| Call center dashboard | `/callcenter` |

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Create `.env`

Add the following variables to `.env`:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
VITE_OPENAI_API_KEY=your_openai_key_for_local_dev_optional
VITE_VAPID_PUBLIC_KEY=your_vapid_public_key_optional
```

Notes:

- `VITE_OPENAI_API_KEY` is used only for local development through the Vite proxy path.
- Hospital discovery works best when the Google Places API is enabled for the same Google Cloud project as your Maps key.
- If Places is unavailable, the app falls back to OpenStreetMap hospital search.

### 3. Set up the database

Run the SQL files in Supabase SQL Editor as needed:

- `supabase_schema.sql`  
  Creates core tables, relations, and baseline demo data.

- `supabase_fix_rider_login.sql`  
  Helps align a rider auth user with the matching `riders` table row.

- `supabase_seed_demo_rider.sql`  
  Prepares a sample rider profile for testing.

- `supabase_remove_lagos_seed.sql`  
  Removes earlier fixed Lagos hospitals so nearby hospital discovery can stay location-agnostic.

### 4. Start the app

```bash
npm run dev
```

### 5. Build for production

```bash
npm run build
```

## Supabase Setup Notes

MedEvac depends on several Supabase tables, including:

- `patients`
- `riders`
- `rides`
- `messages`
- `zones`
- `hospitals`
- `wrong_rider_reports`
- `ride_rejections`
- `rider_absences`

For the current demo workflow:

- rider IDs must match the corresponding `auth.users.id`
- riders must have `is_verified = true` before they can log in
- row-level security is intentionally disabled in the current hackathon setup

## Hospital Discovery

MedEvac no longer relies on hardcoded Lagos hospitals for patient discovery.

Current behavior:

1. Patient location is requested from the browser.
2. Nearby hospitals are searched using Google Places.
3. If Google Places is unavailable, OpenStreetMap is used as a fallback.
4. The nearest hospital can be written into the `hospitals` table for ride assignment and tracking.

This keeps demos and usage location-agnostic, provided GPS permission is granted and location services are accurate.

## Edge Functions and APIs

### Supabase Edge Functions

- `supabase/functions/notify-hospital`
  Sends hospital notifications through Twilio WhatsApp with SMS fallback.

- `supabase/functions/send-rider-push`
  Sends push notifications to subscribed riders.

### Vercel API

- `api/ai.js`
  Production proxy for AI assistant requests.

## Deployment

The app is configured for Vercel. `vercel.json` rewrites all non-API routes to `index.html` and preserves `/api/*` serverless routes.

Typical deployment flow:

1. Push the repository to GitHub
2. Import the project into Vercel
3. Add the required environment variables
4. Update Google Maps / Places referrer restrictions to include the deployed domain

## Current Product Status

This repository is a strong working prototype, but some features depend on external service configuration.

Working well in the current codebase:

- patient, rider, admin, and call center interfaces
- emergency request flow
- rider assignment flow
- live ride tracking
- admin monitoring and rider supervision
- real nearby hospital discovery
- modernized UI system and accessibility improvements

Requires additional external setup to work end-to-end:

- AI responses through OpenAI billing and quotas
- Twilio hospital alerts
- web push notifications with VAPID configuration
- production-grade auth and RLS policies

## Demo Tips

For the most accurate demo:

- use real mobile devices instead of laptops when testing GPS
- allow location permission for both patient and rider devices
- put the rider on duty before triggering an emergency
- verify the rider record is approved and linked correctly in Supabase

## Scripts

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## Design Notes

The UI follows a calm, high-trust emergency design language:

- restrained neutral surfaces
- semantic emergency and status colors
- shared design tokens
- reusable components for buttons, cards, inputs, badges, and pills
- mobile-first patient and rider experiences

## Security Note

This repository is currently optimized for demo and hackathon velocity, not full production hardening. Before real-world deployment, the following should be completed:

- restore and test robust RLS policies
- add real admin and call center authentication
- validate audit logging and alerting workflows
- complete secret management and service hardening

## Documentation

The deeper product and architecture specification lives in:

- `MedEvac_Master.md`

That document describes the broader product vision, domain rules, and system requirements behind this implementation.
