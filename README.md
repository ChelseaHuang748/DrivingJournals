# Driving Journal

An iOS road trip app built by a two-person team with React Native and Expo.


## Team and My Role

A two-person project. My teammate set up the project and built GPS tracking and SQLite storage. I built the rest:

- **Lyrics:** Spotify authentication, lyrics fetching and sync, Live Activities and CarPlay display
- **Maps and journeys:** route display and journey detail page
- **Data:** weather recording, backup export and import
- **UI:** settings page and glass-style design

  
## Screenshots


<img width="303" height="655" alt="Journey detail screen" src="https://github.com/user-attachments/assets/78f10894-9500-4b4a-956e-b6a877548939" />  
<img width="303" height="655" alt="Lyrics screen" src="https://github.com/user-attachments/assets/d4f3dd67-e637-4605-8ce9-4a857205716f" />

<p><em>Screenshots from an earlier version. The current UI uses a glass-style design.</em></p>

## Features

- **Journey tracking:** real-time and background GPS, configurable accuracy and interval
- **Journey history:** route map, distance, duration, average and max speed, elevation change
- **Weather:** saved with each journey (Open-Meteo)
- **Lyrics:** synced lyrics for the current Spotify track from multiple providers
- **Live Activities and CarPlay:** lyrics on the Lock Screen and car display
- **Backup:** export and import journey data

## Tech Stack

TypeScript, React Native, Expo, Expo Router, SQLite, Zustand

## Getting Started

Requires macOS with Xcode and a Spotify developer app.

1. `yarn install`
2. In the Spotify developer dashboard, add `drivingjournal://spotify-callback` as a redirect URI
3. Create a `.env` file: `EXPO_PUBLIC_SPOTIFY_CLIENT_ID=your_client_id`
4. `yarn ios`

