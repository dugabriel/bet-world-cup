# Bet World Cup
Bet World Cup is a web app for running a 2026 World Cup betting pool.
Users can log in, place score predictions, and follow a live leaderboard.
Admins can publish match results, trigger tournament progression, and recalculate points automatically.

## AI authorship note
This project was created with AI support.
It also includes a Google login flow used for Antigravity testing scenarios.

## Main features
- Google OAuth login (with optional mock login for local development).
- Tournament seeding with **104 matches** (group stage + knockout rounds).
- Automatic tournament progression (Round of 32, Round of 16, quarter-finals, semi-finals, third place, final).
- Knockout stage unified in a single **Mata Mata** tab with bracket sections.
- Betting lock after match start time.
- Points system:
  - Exact score: **5 points**
  - Correct outcome (win/draw/loss): **3 points**
  - Wrong outcome: **0 points**
- Admin panel to update scores, configure upcoming knockout pairings, and preload researched qualified teams for Round of 32.
- Leaderboard ranking by total points.

## Tech stack
- Node.js
- Express
- MongoDB + Mongoose
- EJS templates
- Passport (Google OAuth 2.0)
- Express Session + connect-mongo

## Project structure
- `index.js`: app entrypoint and middleware/routes wiring.
- `config/`: database and Passport configs.
- `models/`: MongoDB models (`User`, `Match`, `Bet`).
- `routes/`: auth, betting, home/rules, and admin endpoints.
- `services/tournamentService.js`: seeding, bracket progression, and scoring logic.
- `views/`: EJS pages.
- `public/`: static assets (CSS/JS).
- `scripts/test-progression.js`: full tournament progression test script.

## Requirements
- Node.js 18+ (recommended)
- npm
- MongoDB connection string (local or Atlas)
- Google OAuth app (only if testing Google login)

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Create your local `.env` file with the variables below.
3. Start the app:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000`.

## Environment variables
Create a `.env` file in the project root:

```env
PORT=3000
MONGODB_URI=your_mongodb_connection_string
SESSION_SECRET=your_session_secret
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:3000/auth/google/callback
MOCK_LOGIN=true
```

### Notes
- Set `MOCK_LOGIN=true` to enable local test users without Google OAuth.
- If Google credentials are missing, Google login is disabled automatically.

## Development usage
- Start normally:
  ```bash
  npm start
  ```
- Alternative (same behavior in current scripts):
  ```bash
  npm run dev
  ```

## Test tournament progression
Run the full progression script (it resets match/user/bet data in the configured database):

```bash
node scripts/test-progression.js
```

## Admin flow
- Log in with an admin user.
- Open `/admin`.
- Update match scores.
- For knockout draws, fill penalties to decide winners.
- Tournament bracket and user points are updated automatically.

## Security checklist
- Never commit real credentials in `.env`.
- Use strong values for `SESSION_SECRET`.
- In production, configure secure cookies (`secure: true`) behind HTTPS.
