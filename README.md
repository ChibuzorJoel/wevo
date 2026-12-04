# Wevo — Mobile app (Expo SDK 54)

Expo Router · React Native · TypeScript · Socket.io client. Themes: Dark, Light, Gold (violet brand from the logo).

## Run
```bash
npm install
cp .env.example .env     # optional: EXPO_PUBLIC_API_URL=http://<your-pc-ip>:5000
npx expo start           # press a / i / w
npm run typecheck
```
The API URL is auto-detected from the Expo dev host (port 5000). You can also change it at runtime from **Welcome → Server settings** or **Settings → Help → Server connection**.

## Screens
Welcome · Login (with 2FA) · Register · Profile (posts, matches, badges) · Chat (1-on-1, groups, coin offers, screenshots, declare winner) · Servers (events, ready-to-contest, open challenges) · Notifications · Settings (profile, notifications, privacy, theme, security, server prefs, help) · Wallet · Advertise · Moderator panel (staff only).
