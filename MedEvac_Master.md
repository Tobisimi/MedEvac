# MedEvac — Master Project Document

> This is the single source of truth for the MedEvac project. Every product decision, technical specification, database schema, feature requirement, design rule, and security requirement is defined here. When instructions in this document conflict with anything else — code comments, previous conversations, or partial notes — this document takes precedence.

---

## Part 1 — What MedEvac Is

MedEvac is a community emergency mobility platform that reduces preventable deaths in underserved Nigerian communities by dispatching verified tricycle (keke) riders to transport patients to the nearest hospital during medical emergencies — accessible via a single button tap or a phone call.

### The Problem

In dense Nigerian neighbourhoods, people die from medical emergencies that were survivable, simply because:
- Ambulances are unavailable, unaffordable, or cannot navigate local roads
- Emergency response infrastructure is weak or non-existent
- Many residents do not own smartphones or have internet access

### The Solution

Every Nigerian neighbourhood already has keke riders — local, affordable, and familiar with every road and landmark. MedEvac organises them into a disciplined, on-demand emergency transport fleet activated by a single button tap or a phone call.

### The Three Layers

MedEvac is not just an app. It is a system made of three layers:

**1. Human Infrastructure**
Physically interviewed, background-checked, trained keke riders embedded in each community. They wear a MedEvac vest on all shifts. They are paid monthly based on completed trips.

**2. Community Adoption**
Before MedEvac launches in any neighbourhood, the team holds a physical orientation — teaching residents what MedEvac is, how to use it, and onboarding as many as possible. Those without smartphones are introduced to the call-in hotline.

**3. Technology Platform**
The React PWA connecting patients, riders, admins, and call center operators in real time.

### Scale Vision

- **Phase 1:** Nigeria — Lagos, Abuja, and other dense urban communities
- **Phase 2:** Africa — tuk-tuks (East Africa), zemidjan (Benin, Togo), bodaboda (Uganda, Kenya)
- **Future:** Native iOS and Android applications

### One-Sentence Description

MedEvac is a community emergency mobility platform that dispatches verified, trained tricycle riders to transport patients to the nearest hospital during medical emergencies — accessible via a single button tap or a phone call.

---

## Part 2 — System Architecture

### 2.1 Platform

This is a **Progressive Web App (PWA)** built in React with Vite. It is not a native app. Patients and riders install it to their home screen via the browser — no app store, no APK.

### 2.2 Four Interfaces

| Interface | Users | Layout |
|---|---|---|
| Patient App | Patients | Mobile-first |
| Rider App | Keke riders | Mobile-first |
| Admin Dashboard | MedEvac staff | Desktop-first |
| Call Center Dashboard | Operators | Desktop-first |

All four interfaces live in one React codebase, separated by route prefix: `/patient/...`, `/rider/...`, `/admin/...`, `/callcenter/...`.

### 2.3 Tech Stack

| Layer | Technology | Constraint |
|---|---|---|
| Framework | React (Vite) | Do not change |
| Styling | Tailwind CSS v3.4.0 | Do NOT upgrade to v4 — breaks PostCSS |
| Database + Auth | Supabase (PostgreSQL + Auth + Realtime) | Do not change |
| Maps | Google Maps API via `@react-google-maps/api` | Do not change |
| AI Assistant | OpenAI GPT-4o (text) + Whisper API (voice) | Do not change |
| Hospital Alerts | Twilio — WhatsApp primary, SMS fallback | Do not change |
| Real-time | Supabase Realtime subscriptions | Replace all polling with this |
| PWA | vite-plugin-pwa | Already installed |
| Hosting | Vercel (frontend) | Deploy early, keep updated |

### 2.4 Zone & Dispatch Logic

- Every zone has exactly **2 riders**: a Primary and a Backup
- Emergency triggered → Primary rider gets request first, has **60 seconds** to accept
- Primary rejects or times out → system auto-escalates to Backup immediately
- Both unavailable → zone flagged **UNCOVERED**, admin alerted immediately
- Admin dashboard zone status: **GREEN** (both available) | **YELLOW** (one available) | **RED** (uncovered)

### 2.5 The Emergency Flow — End to End

1. Patient presses **GET HELP NOW**
2. App captures GPS coordinates. System finds nearest available rider in patient's zone.
3. **Landmark input** appears — patient types a local landmark (e.g. "blue gate near filling station"). Auto-submits after 30 seconds whether filled or blank.
4. Rider receives alert (push notification + in-app). **60-second countdown** starts.
5. Rider accepts. Patient sees rider's name, photo, and plate number on tracking screen.
6. Rider navigates to patient. Patient and rider communicate via in-app chat — phone numbers are never shown.
7. Rider taps **PATIENT PICKED UP** → hospital automatically notified via WhatsApp/SMS.
8. Rider navigates to nearest hospital. Patient sees live map with ETA.
9. Rider taps **PATIENT DROPPED OFF** → ride closes, stats logged.

The **AI First-Aid Assistant** is available throughout — patient types or voice-records their situation and receives calm, numbered first-aid instructions while waiting for the rider.

---

## Part 3 — Database Schema

> RLS is currently disabled on `patients`, `riders`, and `rides` for development speed. This is a known state. Do not re-enable without writing and testing correct policies. All tables include `created_at` and `updated_at` timestamps.

### 3.1 patients

| Field | Type | Required | Notes |
|---|---|---|---|
| id | UUID | Yes | Primary key — must match `auth.users` id exactly |
| full_name | text | Yes | |
| phone_number | text | Yes | Never exposed in any UI component |
| age | integer | No | |
| gender | text | No | |
| blood_group | text | No | Included in hospital alert message |
| medical_conditions | text[] | No | Array e.g. `['Asthma', 'Pregnancy']`. Included in hospital alert. |
| emergency_contact_name | text | No | |
| emergency_contact_phone | text | No | |

### 3.2 riders

| Field | Type | Required | Notes |
|---|---|---|---|
| id | UUID | Yes | Matches `auth.users` id |
| full_name | text | Yes | |
| phone_number | text | Yes | Used by call center only — never shown to patients |
| profile_photo_url | text | Yes | Shown to patient on tracking screen before rider arrives |
| vehicle_plate_number | text | Yes | Shown to patient on tracking screen |
| zone_id | UUID | Yes | FK → zones |
| status | text | Yes | `available` \| `unavailable` \| `on_trip` \| `suspended` |
| shift_schedule | jsonb | Yes | Array of `{day, start_time, end_time}` — 4-hour blocks |
| current_lat | float8 | Yes | Updated every 5 seconds while on duty |
| current_lng | float8 | Yes | Updated every 5 seconds while on duty |
| is_verified | boolean | Yes | Set true by admin after physical vetting. Unverified riders cannot log in. |
| warning_count | integer | Yes | Default 0. Increments on unjustified rejection. |
| monthly_trips_count | integer | Yes | Default 0. Increments on each `dropped_off` event. |
| push_subscription | jsonb | No | Web Push subscription object. Saved when rider grants notification permission. |

### 3.3 rides

| Field | Type | Required | Notes |
|---|---|---|---|
| id | UUID | Yes | Primary key |
| patient_id | UUID | Yes | FK → patients. Was removed as workaround — must be restored and working. |
| rider_id | UUID | No | FK → riders. Null until a rider accepts. |
| zone_id | UUID | Yes | Zone where emergency occurred |
| patient_lat | float8 | Yes | Captured at button press |
| patient_lng | float8 | Yes | Captured at button press |
| landmark_note | text | No | Patient-typed. Can be blank. |
| hospital_id | UUID | No | Nearest hospital. Auto-assigned on ride creation. |
| status | text | Yes | Only valid values: `pending` → `accepted` → `picked_up` → `dropped_off` or `cancelled`. No other values ever. |
| requested_at | timestamptz | Yes | Set at ride creation |
| accepted_at | timestamptz | No | Set when rider taps ACCEPT |
| picked_up_at | timestamptz | No | Set when rider taps PATIENT PICKED UP. Triggers hospital notification. |
| dropped_off_at | timestamptz | No | Set when rider taps PATIENT DROPPED OFF |
| hospital_notified | boolean | Yes | Default false. Set to true after Twilio message sent successfully. |
| created_by_operator | boolean | Yes | Default false. True if initiated by call center operator. |

### 3.4 messages

| Field | Type | Required | Notes |
|---|---|---|---|
| id | UUID | Yes | Primary key |
| ride_id | UUID | Yes | FK → rides |
| sender_role | text | Yes | `patient` \| `rider` only |
| content | text | Yes | Message text. Must never contain phone numbers or PII. |
| sent_at | timestamptz | Yes | Auto-generated |

### 3.5 zones

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| name | text | Zone name e.g. "Mushin North" |
| primary_rider_id | UUID | FK → riders |
| backup_rider_id | UUID | FK → riders |
| status | text | `green` \| `yellow` \| `red` — computed from rider availability |

### 3.6 hospitals

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| name | text | |
| address | text | |
| lat | float8 | |
| lng | float8 | |
| phone_number | text | Used as SMS fallback |
| whatsapp_number | text | Primary notification channel |
| zone_id | UUID | FK → zones |

### 3.7 wrong_rider_reports

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| ride_id | UUID | FK → rides |
| patient_id | UUID | FK → patients |
| timestamp | timestamptz | Auto-generated |

### 3.8 ride_rejections

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| rider_id | UUID | FK → riders |
| ride_id | UUID | FK → rides |
| reason_given | text | Required — rider must supply a reason |
| timestamp | timestamptz | Auto-generated |

### 3.9 rider_absences

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| rider_id | UUID | FK → riders |
| shift_date | date | The shift the rider cannot attend |
| reason | text | Required |
| submitted_at | timestamptz | Auto-generated. System must reject submissions < 24 hours before shift_date. |

---

## Part 4 — Patient Application

> This is the most critical interface. Every design and performance decision must prioritise it. It must work under panic conditions on a low-end Android phone with poor signal.

### 4.1 Routes

- `/patient/register`
- `/patient/login`
- `/patient` — Home screen
- `/patient/ride-tracking/:rideId` — Live tracking
- `/patient/ai-assistant` — AI first-aid assistant
- `/patient/history` — Ride history
- `/patient/profile` — Profile settings

### 4.2 Registration

**Required fields:** email, password, full name, phone number

**Optional fields:** age, gender, blood group, medical conditions (multi-select with these options: Asthma, Hypertension, Diabetes, Pregnancy, Epilepsy, Allergies — plus free text for anything else), emergency contact name, emergency contact phone

**Behaviour:**
- On submit: create user in `auth.users` AND insert into `patients` table. Both must succeed. If either fails, the registration fails — do not leave a dangling auth user with no patient record.
- On success: user is automatically logged in and taken to the home screen
- Phone number stored in `patients` table — never returned to the frontend in any rendered component

### 4.3 Login

- Email + password
- Persistent session — user stays logged in until they explicitly log out
- On success: navigate to `/patient`

### 4.4 Home Screen

**Layout requirements:**
- The **GET HELP NOW** button is the dominant element — large, full-width, red, centred, above the fold
- It must be reachable in **exactly one tap** from a logged-in state. No additional confirmation dialogs before the button press triggers the flow.
- Below the button: list of 3 nearest hospitals (name, distance, estimated travel time). This may be hardcoded for now, but must show real data.
- Bottom navigation: Home | AI Assistant | Ride History | Profile

### 4.5 Emergency Button Flow

**Step 1 — Button press**
- Immediately capture GPS coordinates via `navigator.geolocation`
- Show loading state: "Finding your rider..."
- Query available riders in the patient's zone, sorted by distance
- Create a ride record in the `rides` table with `status = pending`, `patient_lat`, `patient_lng`, `patient_id`, `requested_at`

**Step 2 — Landmark input**
- Immediately after ride creation, show a text input: "Add a landmark to help your rider find you (optional)"
- Placeholder: "e.g. Blue gate near the filling station"
- Show a visible countdown from 30 seconds
- On expiry OR on manual "Submit" tap: submit the ride with whatever landmark text is present, even if blank
- This is the implementation:
```js
useEffect(() => {
  if (!showLandmark) return
  const timer = setTimeout(() => {
    if (!loading) submitRide()
  }, 30000)
  return () => clearTimeout(timer)
}, [showLandmark])
```

**Step 3 — Navigation to tracking**
- After successful ride creation and landmark submission, navigate immediately to `/patient/ride-tracking/:rideId`
- No unnecessary delay or intermediate screens

### 4.6 Ride Tracking Screen

**Map:**
- Google Maps renders with: patient location pin, rider's live location (moving icon updated every 5 seconds), target hospital pin
- ETA displayed and updated every 30 seconds
- After pickup confirmed: map shows route from current location to hospital

**Rider info panel:**
- Rider's full name
- Rider's profile photo
- Rider's vehicle plate number
- This panel must appear as soon as a rider accepts — not before

**THIS IS NOT MY RIDER button:**
- Visible at all times from the moment a rider accepts until the ride is dropped off
- On tap: insert into `wrong_rider_reports`, set ride `status = cancelled`, show patient: "Alert sent to MedEvac team. Do NOT enter the vehicle.", fire immediate priority alert to admin via Supabase Realtime

**In-app chat:**
- Chat panel visible on this screen
- Patient can send messages
- Rider's messages appear in real time via Supabase Realtime subscription on `messages` table filtered by `ride_id`

**Real-time updates:**
- Subscribe to Supabase Realtime on the `rides` table for this specific `ride_id` — status changes update the screen without polling
- Subscribe to Supabase Realtime on the `messages` table filtered by `ride_id`
- Poll `riders.current_lat` and `riders.current_lng` every 5 seconds to update the rider's map position

**Known bug to fix:** The tracking screen currently fails to load ride data and shows "Loading ride details..." indefinitely. The fix: fetch the ride record first and allow partial render — if `rider_id` is null (no rider yet), render the map and landmark info without the rider panel. Render the rider panel only once `rider_id` is set.

### 4.7 AI First-Aid Assistant

**Access:** Bottom navigation tab, and automatically surfaced during an active ride

**Input modes:**

*Text:* Patient types their situation into a text field — sent to GPT-4o

*Voice:*
- Patient holds a microphone button and records audio
- Audio is sent to the **OpenAI Whisper API** for transcription
- Transcription is shown in an **editable text field** so the patient can correct mistakes before sending
- After the patient confirms (or edits) the transcript, it is sent to GPT-4o for first-aid guidance
- The microphone button must be clearly labelled: "Speak clearly. MedEvac understands Nigerian English."

**GPT-4o behaviour — these rules are non-negotiable:**
- Must NEVER diagnose a disease or condition
- Must NEVER replace or contradict a doctor's advice
- Must ALWAYS display this disclaimer on every response, verbatim: *"MedEvac AI provides first-aid guidance only and does not replace professional medical care."*
- Responses must be numbered, calm, and actionable — no medical jargon
- Must always end with: "Emergency transport has been contacted. Stay calm."

**Example system prompt:**
```
You are MedEvac's first-aid assistant. A patient or bystander is describing a medical emergency. 
Provide calm, numbered, actionable first-aid steps they can take right now. 
Do not diagnose any condition. Do not contradict or replace professional medical advice. 
After every response, add this disclaimer on a new line: 
"MedEvac AI provides first-aid guidance only and does not replace professional medical care."
End every response with: "Emergency transport has been contacted. Stay calm."
```

**Implementation:**
- Local dev: Vite proxy to OpenAI using `VITE_OPENAI_API_KEY` in `.env`
- Production (Vercel): `/api/ai` serverless route using `OPENAI_API_KEY` (server-only, no `VITE_` prefix)
- Voice flow: record → Whisper transcribes → patient edits transcript → confirm → GPT-4o guidance

### 4.8 Ride History

- List of all completed rides for the logged-in patient where `status = dropped_off`
- Each item shows: date, rider name, hospital reached, ride duration
- Tap any ride to see full details including the complete in-app chat log for that ride

---

## Part 5 — Rider Application

> Riders use this on their personal phones during a 4-hour shift. All primary action buttons must be large enough to tap with a thumb on a moving tricycle (minimum 48px height, prefer 64px). Alert sounds must be loud and distinct.

### 5.1 Routes

- `/rider/login`
- `/rider` — Home / shift management
- `/rider/active-ride/:rideId`

### 5.2 Access Control

- Only riders with `is_verified = true` may log in
- If `is_verified = false`: show a clear message "Your account is pending verification by the MedEvac team." and do not grant access
- Persistent session

### 5.3 Rider Home / Shift Screen

**On-duty toggle:**
- Large toggle: **GO ON DUTY** / **GO OFF DUTY**
- On GO ON DUTY:
  - Update `riders.status = available` in Supabase
  - Begin broadcasting GPS via `navigator.geolocation.watchPosition` — update `riders.current_lat` and `riders.current_lng` every 5 seconds
  - Request notification permission (for push notifications)
  - Begin listening for pending rides via Supabase Realtime subscription

**Absence reporting:**
- Button: "Report Unavailability for Upcoming Shift"
- Opens a form: shift date, reason (required)
- Insert into `rider_absences`
- System must reject the submission if `shift_date` is less than 24 hours from now and show: "Absence must be reported at least 24 hours in advance."

### 5.4 Incoming Emergency Request Screen

When a pending ride is found for this rider's zone:

- Play a loud audio alert immediately
- Show: patient approximate location on a small map, landmark note (if present — display prominently), distance from rider to patient, estimated travel time
- Show: large green **ACCEPT** button and a smaller **REJECT** button
- Show: **60-second countdown timer** — visible, counting down
- On expiry with no action: automatically pass the request to the zone's backup rider. Clear this rider's screen. If this rider IS the backup and also doesn't respond: alert admin immediately.

**Rejection flow:**
- Rider taps REJECT → mandatory free-text reason field appears
- Reason is required — cannot submit without it
- On submit: insert into `ride_rejections` (rider_id, ride_id, reason_given, timestamp), increment `riders.warning_count` by 1, notify admin via Supabase Realtime

### 5.5 Active Ride Screen — Three Action Buttons

| Button | When to Tap | System Actions |
|---|---|---|
| **ACCEPT** | Rider is going to the patient | Set `rides.status = accepted`, set `rides.rider_id`, set `rides.accepted_at`. Notify patient via Realtime. Open Google Maps navigation to patient's GPS coordinates. |
| **PATIENT PICKED UP** | Patient is seated in the vehicle | Set `rides.status = picked_up`, set `rides.picked_up_at`. Trigger hospital WhatsApp/SMS notification (see Part 8). Switch Google Maps navigation to nearest hospital. Update rider status to `on_trip`. |
| **PATIENT DROPPED OFF** | Patient has been delivered to hospital | Set `rides.status = dropped_off`, set `rides.dropped_off_at`. Increment `riders.monthly_trips_count` by 1. Set `riders.status = available`. Navigate rider back to `/rider`. |

### 5.6 Navigation

- On ACCEPT: Google Maps opens (or is embedded) showing route to patient's GPS pin
- After PATIENT PICKED UP: navigation switches to nearest hospital
- Hospital name, address, and distance must be visible on screen at all times during an active ride

### 5.7 In-App Chat (Rider Side)

- Chat panel accessible during active ride
- Rider can send and receive messages
- Messages stored in `messages` table with `sender_role = rider`
- Updates via Supabase Realtime subscription on `messages` filtered by `ride_id`

**Exception — call-center-initiated rides:**
If `rides.created_by_operator = true`, show the patient's phone number to the rider directly instead of the chat panel. The call center operator has already verified the caller, so direct contact is appropriate in this case only.

---

## Part 6 — Admin Dashboard

> Desktop-first. All data updates via Supabase Realtime — no polling anywhere on this interface.

### 6.1 Routes

- `/admin/login`
- `/admin` — Overview panel
- `/admin/rides` — All rides
- `/admin/riders` — Rider management
- `/admin/hospitals` — Hospital management
- `/admin/analytics` — Analytics

### 6.2 Overview Panel

**Live count cards:**
- Active Rides (status = accepted or picked_up)
- Pending Rides (status = pending)
- Available Riders (status = available)
- Zones Uncovered (status = red)

**Live map:**
- Google Maps showing all active rides
- Rider icons (moving, updated from `current_lat`/`current_lng`)
- Patient location pins
- Hospital pins
- Tap any ride on the map to open its detail view

**Zone coverage panel:**
- Each zone shown as a card with: zone name, status (GREEN/YELLOW/RED), rider names and their current status
- Updates in real time via Supabase Realtime on `riders` table

**Alert feed:**
- Chronological feed of: uncovered zones, wrong-rider reports, unanswered requests
- Wrong-rider reports must trigger an audio alert AND appear at the top of the feed in red
- Each alert shows timestamp and a link to the relevant ride
- Admin must acknowledge wrong-rider alerts — they do not auto-dismiss

**All data subscriptions via Supabase Realtime on:** `rides`, `riders`, `wrong_rider_reports`, `zones`

### 6.3 Ride Detail View

Accessible by tapping any ride on the map or list:
- Patient name, age, blood group, medical conditions
- Rider name and plate number
- Current ride status
- All timestamps: requested_at, accepted_at, picked_up_at, dropped_off_at
- Hospital name and ETA
- Full in-app chat log (read-only for admin)
- Hospital notification status (sent / not sent)

### 6.4 Rider Management

- List all riders: name, zone, status, shift schedule, warning count, monthly trip count
- **Approve rider:** set `is_verified = true` (rider can now log in)
- **Edit zone assignment:** change `zone_id`
- **Issue warning:** increment `warning_count`, add a note
- **Suspend rider:** set `status = suspended`
- **Remove rider:** deactivate account
- **View rejection history:** all rows from `ride_rejections` for this rider
- **View absence requests:** all rows from `rider_absences` for this rider — admin can flag any that were submitted inside the 24-hour window

### 6.5 Hospital Management

- Register a hospital: name, address, lat, lng, phone_number, whatsapp_number, zone_id
- Edit hospital details
- Assign/reassign hospital to a zone
- View notification log: every ride where `hospital_notified = true` for this hospital

### 6.6 Analytics

- Total rides: today / this week / this month
- Average response time: `requested_at` → `accepted_at`
- Average pickup time: `accepted_at` → `picked_up_at`
- Busiest zones and hours
- Rider performance: trips completed, average response time per rider
- All data exportable as CSV

---

## Part 7 — Call Center Dashboard

> For operators handling callers who do not own smartphones or have internet access. Desktop-first.

### 7.1 Workflow

1. Operator receives a call on the MedEvac hotline
2. Operator opens the **New Emergency** form
3. Operator enters: patient name (optional), location description / landmark (required), caller's phone number (required in this case — the operator has verified the caller)
4. Operator selects the correct zone from a dropdown
5. Operator clicks **DISPATCH** — system creates a ride record with `created_by_operator = true` and dispatches to the zone's primary rider via the normal dispatch flow
6. Operator sees the ride appear in their active calls panel and can monitor it in real time
7. If no rider responds: operator is shown an alert and can view the registered rider list to call them manually

### 7.2 Active Calls Panel

- Shows all call-center-initiated rides currently in progress
- Each card shows: patient name/description, zone, rider assigned, status, time elapsed
- One-click escalation to admin for any active call

---

## Part 8 — Hospital Notification System

> No hospital-side app or login is required. Hospitals receive automated messages. A hospital portal is a planned future feature and is not in scope for this build.

### 8.1 Trigger

Notification is sent the moment the rider taps **PATIENT PICKED UP** and the `rides.picked_up_at` timestamp is set.

### 8.2 Message Format

```
MEDEVAC ALERT — Patient Incoming
Patient: [full_name], [age], [gender]
Blood Group: [blood_group]
Known Conditions: [medical_conditions joined with comma]
ETA: [calculated minutes] minutes
Rider: [rider first name] | Plate: [vehicle_plate_number]
— MedEvac Emergency Platform
```

**Null handling:** If any field is null or empty in the patient's profile, omit that line entirely from the message. Never show "null", "undefined", or an empty field label.

### 8.3 Delivery

- **Primary:** WhatsApp message via Twilio WhatsApp API to `hospitals.whatsapp_number`
- **Fallback:** SMS via Twilio to `hospitals.phone_number` if WhatsApp delivery fails
- On successful send: set `rides.hospital_notified = true`
- On failure: log the error, do not silently fail — admin should be able to see that notification failed for a given ride
- Both the patient tracking screen and the rider active ride screen must show **"Hospital Notified ✓"** once `hospital_notified = true`

---

## Part 9 — PWA Requirements

### 9.1 manifest.json

Must exist at `public/manifest.json` with these exact values:

```json
{
  "name": "MedEvac",
  "short_name": "MedEvac",
  "description": "Community Emergency Mobility Platform",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#1A1A2E",
  "theme_color": "#C0392B",
  "orientation": "portrait",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

### 9.2 index.html Meta Tags

These must be present in `<head>`:

```html
<link rel="manifest" href="/manifest.json" />
<meta name="theme-color" content="#C0392B" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="default" />
<meta name="apple-mobile-web-app-title" content="MedEvac" />
<link rel="apple-touch-icon" href="/icons/icon-192.png" />
```

### 9.3 App Icons

Three PNG files must exist at `public/icons/`:

| File | Size | Design |
|---|---|---|
| icon-192.png | 192 × 192px | Red background (#C0392B), white MedEvac icon or cross centred |
| icon-512.png | 512 × 512px | Same design |
| icon-512-maskable.png | 512 × 512px | Same design but keep logo within the inner 80% safe zone |

### 9.4 Service Worker

`vite-plugin-pwa` is installed. `vite.config.js` must include:

```js
import { VitePWA } from 'vite-plugin-pwa'

VitePWA({
  registerType: 'autoUpdate',
  includeAssets: ['icons/*.png'],
  manifest: false,
  workbox: {
    globPatterns: ['**/*.{js,css,html,ico,png,svg}']
  }
})
```

### 9.5 Push Notifications for Riders

**Frontend — on GO ON DUTY:**
```js
async function requestNotificationPermission() {
  const permission = await Notification.requestPermission()
  if (permission === 'granted') {
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(import.meta.env.VITE_VAPID_PUBLIC_KEY)
    })
    await fetch('/riders/push-subscription', {
      method: 'POST',
      body: JSON.stringify(subscription),
      headers: { 'Content-Type': 'application/json' }
    })
  }
}
```

**Backend — on dispatch:**
```js
const webpush = require('web-push')
webpush.setVapidDetails(
  'mailto:team@medevac.ng',
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
)

async function notifyRider(riderSubscription, rideDetails) {
  const payload = JSON.stringify({
    title: 'EMERGENCY REQUEST',
    body: `Patient nearby — ${rideDetails.distance}km away. Tap to respond.`,
    icon: '/icons/icon-192.png',
    data: { rideId: rideDetails.id }
  })
  await webpush.sendNotification(riderSubscription, payload)
}
```

**Key generation (one-time setup):**
```
npx web-push generate-vapid-keys
```
Add output to `.env` as `VITE_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`.

### 9.6 Install Prompt

- Listen for `beforeinstallprompt` event in **Patient and Rider apps only**
- Show a banner: "Add MedEvac to your phone" when the event fires
- On tap: call `installPrompt.prompt()`
- **Do NOT show on Admin or Call Center dashboards**
- For iOS Safari: show a tooltip "Tap Share → Add to Home Screen" since `beforeinstallprompt` is not supported on iOS

### 9.7 Verification

- Lighthouse PWA audit score must be 90 or above
- App must install to Android home screen and launch in standalone mode (no browser chrome)

---

## Part 10 — Security Requirements

These are non-negotiable and apply to every file in the codebase.

### 10.1 Environment Variables

All API keys and secrets must use environment variables. Never hardcode them.

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=        # New publishable key (sb_publishable_...)
VITE_GOOGLE_MAPS_API_KEY=      # Regenerated. Restricted to localhost:5173 and production domain.
VITE_OPENAI_API_KEY=           # Local dev only (Vite proxy). Do not rely on this in production.
OPENAI_API_KEY=                # Vercel / server only — powers /api/ai in production
VITE_TWILIO_ACCOUNT_SID=
VITE_TWILIO_AUTH_TOKEN=
VITE_TWILIO_WHATSAPP_FROM=     # whatsapp:+14155238886
VITE_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=             # Server-side ONLY. No VITE_ prefix. Never in client code.
```

### 10.2 What Must Never Appear in Client-Side Code

- `VAPID_PRIVATE_KEY` — server/edge function only
- `VITE_TWILIO_AUTH_TOKEN` — route through a Supabase Edge Function
- Any hardcoded JWT token, API key, or secret string

### 10.3 What Must Never Appear in the UI

- Any patient's or rider's phone number, except:
  - **Exception:** call-center-initiated rides (`created_by_operator = true`) — the rider may see the patient's phone number in this case only

### 10.4 Git Rules

- `.env` must be in `.gitignore`
- `.gitignore` must include: `.env`, `.env.local`, `.env.*.local`, `.env.production`
- `.env` must not appear in `git ls-files` output
- Never commit `.env` under any name or alias

### 10.5 Background — Why Security Matters Here

The `.env` file was previously committed and pushed to a public GitHub repository. The repository was deleted and recreated. All keys were rotated:
- Supabase: new publishable key active, legacy anon key disabled
- Google Maps: key regenerated, restrictions reapplied

The old Supabase key was a legacy JWT (`eyJ...` format). The new one is a publishable key (`sb_publishable_...` format). If the old format appears anywhere in the codebase, it must be removed immediately.

### 10.6 Code-Level Security Rules

- No `console.log` anywhere in the codebase that outputs: phone numbers, GPS coordinates, patient medical data, auth tokens, or API keys
- `phone_number` must never be passed as a prop to any patient-facing or rider-facing UI component (except the call-center exception)
- All API key references in source must use `import.meta.env.VITE_*`
- If a hardcoded secret is found anywhere: stop everything, report it, do not proceed until it is removed

---

## Part 11 — Design System

### 11.1 Colour Tokens

| Token | Hex | Use |
|---|---|---|
| Primary Red | `#C0392B` | Emergency button, headers, accents, brand |
| Dark Navy | `#1A1A2E` | Backgrounds, primary text |
| Slate | `#2C3E50` | Secondary text, section headers |
| Success Green | `#1E8449` | Confirmed states, "Hospital Notified ✓" |
| Warning Amber | `#D68910` | In-progress states |
| White | `#FFFFFF` | Contrast on red/navy |

### 11.2 Typography

- Font: **Inter** or **Poppins** — system fallback: `sans-serif`
- All text must be legible at small sizes on low-resolution screens

### 11.3 UX Principles — Patient App

- **One action per screen** — no decision paralysis under panic
- GET HELP NOW button must be reachable in **one tap** from login — no exceptions
- Status messages must be in plain, human language: "Finding your rider..." not "Querying proximity zone dispatch queue"
- **Every loading state must show a specific message** — no blank screens or spinners with no text
- Every colour-based status indicator must be paired with a text label (never colour alone)

### 11.4 UX Principles — Rider App

- All primary action buttons: minimum **48px height**, prefer **64px**
- Incoming request alert must play an **audible sound**
- The current task (accept/pickup/dropoff) must be the dominant element on screen during an active ride — no clutter

### 11.5 Tone

Calm, confident, fast. The interface must never feel panicked even though the situation may be.

---

## Part 12 — Rider Operations Rules

These are product requirements, not suggestions. They must be enforced by the system.

- Riders work **4-hour shifts**
- Each zone has exactly **2 riders** — one primary, one backup
- Riders must report shift unavailability **at least 24 hours in advance** — the system must block late submissions
- Riders who reject a call must provide a reason — the system must require it
- Unjustified rejections increment `warning_count` — this must happen in code, not just be tracked manually
- Rider GPS must be broadcast every **5 seconds** while on duty
- Riders must be physically vetted and `is_verified = true` before they can log in

---

## Part 13 — Known Workarounds to Resolve

These shortcuts were taken during early development. They are known, accepted states — not bugs introduced by accident. They must all be resolved to get the product to the standard defined in this document.

| # | Workaround | Required Resolution |
|---|---|---|
| 1 | `rides.patient_id` foreign key removed | Restore the FK. Patient registration must reliably insert into `patients` table first. |
| 2 | RLS disabled on `patients`, `riders`, `rides` | Either confirm this is intentionally left off for now, or add correct, tested policies. Document the decision either way. |
| 3 | Polling used instead of Supabase Realtime | Replace all polling on ride status and messages with Supabase Realtime `.on()` subscriptions. |
| 4 | PatientRideTracking.jsx shows "Loading ride details..." indefinitely | Fix the ride fetch query. Allow partial render when `rider_id` is null. |
| 5 | Rider profile photo and plate not in test data | Add `profile_photo_url` and `vehicle_plate_number` to test rider record in Supabase. |

---

## Part 14 — What Is Built, What Is Not

### Built and working (or partially working)

- Project setup: Vite + React + Tailwind v3.4.0 ✅
- Supabase client, auth, core schema ✅
- Patient registration UI ✅ (insert reliability issue — see Part 13)
- Patient login ✅
- Patient home screen with emergency button ✅
- GPS capture and landmark input ✅ (30-second timer not yet implemented)
- Ride creation in database ✅ (FK removed — see Part 13)
- PatientRideTracking.jsx UI structure ✅ (data fetch broken — see Part 13)
- Rider login ✅
- Rider home + on-duty toggle ✅
- Pending ride detection (polling) ✅ (must be replaced with Realtime)
- Incoming request card with accept/reject ✅ (60-second timer not yet implemented)
- RiderActiveRide.jsx with three action buttons ✅ (hospital notification not wired)
- Google Maps API key configured ✅ (not rendering — blocked by tracking screen bug)
- PWA manifest.json and meta tags ✅ (icons missing)
- vite-plugin-pwa installed ✅
- In-app chat UI ✅ (not fully wired end-to-end)
- THIS IS NOT MY RIDER button UI ✅ (backend action not wired)

### Not yet built

- Admin Dashboard (all of it)
- Call Center Dashboard (all of it)
- Hospital SMS/WhatsApp notification via Twilio
- AI First-Aid Assistant (OpenAI GPT-4o + Whisper, editable voice transcript)
- Push notifications for riders (VAPID)
- PWA app icons
- Patient ride history screen
- 30-second landmark auto-submit timer
- 60-second rider request countdown with auto-escalation

---

## Part 15 — Non-Functional Requirements

| Requirement | Specification |
|---|---|
| Performance | Emergency button press to rider notification in under 3 seconds |
| GPS update interval | Rider location updated every 5 seconds while on duty |
| Responsiveness | Patient and Rider apps fully functional at 320px minimum width |
| Reliability | If primary rider doesn't respond in 60 seconds, backup is contacted automatically — no silent failure |
| Accessibility | Emergency button meets WCAG AA contrast. No colour-only indicators. |
| Privacy | Patient medical data encrypted at rest. Phone numbers never in client UI. |
| Offline resilience | Service worker caches app shell for fast repeat loads on poor networks |
| Lighthouse PWA score | 90 or above |

---

*Built for communities. Powered by people. Delivered by technology.*
