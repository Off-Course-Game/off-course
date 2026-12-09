# Off Course

Off Course is a full-stack 2D pirate adventure game developed as a collaborative MVP project.

## Technology Stack

| Technology | Version |
|---|---|
| Node.js (LTS) | 24.16.0 |
| npm | 11.13.0 |
| React | 19.3.1 |
| React Router DOM | 7.18.7 |
| Phaser | 4.2.1 |
| Vite | 8.4.1 |
| Express | 5.3.0 |
| Mongoose | 9.13.1 |
| Dotenv | 18.0.10 |
| Nodemon | 3.1.11 |

MongoDB integration is implemented in the server. The server uses Mongoose to connect to MongoDB and includes the `GameProgress` model.

## 1. Prerequisites

All developers must use the same Node.js and npm versions.

Required tools:

- Node.js 24.16.0 (LTS)
- npm 11.13.0
- Git
- Visual Studio Code or another code editor

### Check Your Current Versions

Open PowerShell and run:

```powershell
node -v
npm -v
git --version
```

Required versions:

```text
v24.16.0
11.13.0
```

If these versions are already installed, skip the Node.js installation step.

### Install Node.js — Windows x64

For standard Windows installations, run:

```powershell
$installer = "$env:TEMP\node-v24.16.0-x64.msi"
Invoke-WebRequest -Uri "https://nodejs.org/dist/v24.16.0/node-v24.16.0-x64.msi" -OutFile $installer
Start-Process msiexec.exe -ArgumentList "/i `"$installer`"" -Wait
```

Complete the installation wizard.

If you use NVM for Windows:

```powershell
nvm install 24.16.0
nvm use 24.16.0
```

Close Visual Studio Code completely and reopen it.

Verify:

```powershell
node -v
npm -v
```

Node.js 24.16.0 includes npm 11.13.0. If npm is different, run:

```powershell
npm install -g npm@11.13.0
```

Do not install the latest Node.js or npm version automatically. Use the versions specified by the project.

## 2. Clone or Synchronize the Repository

### First-Time Setup

```powershell
git clone https://github.com/Off-Course-Game/off-course.git
cd off-course
git switch dev
git pull --ff-only origin dev
```

### Existing Repository

```powershell
git status
```

Make sure your current work is committed or safely saved before switching branches.

```powershell
git switch dev
git pull --ff-only origin dev
```

Do not discard existing work or delete task branches.

## 3. Install Project Dependencies

From the project root:

```powershell
npm --prefix client ci
npm --prefix server ci
```

These commands install dependency versions recorded in the committed `package-lock.json` files.

Do not install project dependencies individually during initial setup. Do not use `npm update` or `npm audit fix --force` without team approval.

## 4. Configure Environment Variables

From the project root, create the local server environment file if it does not already exist:

```powershell
if (-not (Test-Path server/.env)) {
    Copy-Item server/.env.example server/.env
}
```

Configure `server/.env`:

```env
PORT=3000
CLIENT_URL=http://localhost:5173
MONGODB_URI=
MONGODB_TEST_URI=
```

Add the appropriate MongoDB connection strings locally. Do not put real credentials in this README or in `.env.example`.

| Variable | Description |
|---|---|
| `PORT` | Express server port |
| `CLIENT_URL` | Client application origin, reserved for future authentication and request-origin validation |
| `MONGODB_URI` | MongoDB connection string used by the development server |
| `MONGODB_TEST_URI` | MongoDB connection string used by database tests |

### Development and Test Databases

Use separate databases for development and testing.

- Development: configure `MONGODB_URI` to use the team's development database.
- Testing: configure `MONGODB_TEST_URI` to use a separate database named `off_course_test`.

The development and test databases may reside in the same MongoDB Atlas cluster, but they must remain separate databases.

The database test file checks that its connection string points to `off_course_test`. Do not run database tests against the development database.

The MongoDB database user must have the permissions required by the tests, including creating collections and indexes and reading, inserting and deleting test documents in the test database.

Never commit `.env` files or credentials to GitHub. Keep `.env.example` updated with variable names only.

## 5. Verify the Development Environment

Run from the project root:

```powershell
node -v
npm -v

npm --prefix client ls --depth=0
npm --prefix server ls --depth=0

npm --prefix client run lint
npm --prefix client run build

npm --prefix client audit
npm --prefix server audit

git status
```

Expected results:

- Node.js version: `v24.16.0`
- npm version: `11.13.0`
- Project dependencies match the committed lock files.
- ESLint completes without errors.
- The client build succeeds.
- Dependency audits are reviewed.
- No unexpected Git changes are introduced.

Report installation errors or newly reported vulnerabilities to the team.

## 6. Run the Project

Open two separate terminals from the project root.

### Terminal 1 — Server

```powershell
npm --prefix server run dev
```

Server URL: http://localhost:3000

The server loads environment variables and connects to MongoDB before it starts listening for requests. If the database connection fails, the server does not start.

### Development API Proxy

The Vite development server forwards relative `/api` requests to the Express server at `http://localhost:3000`.

The agreed backend port for local development is `3000`.

If the backend port is changed, update both the `PORT` value in `server/.env` and the proxy target in `client/vite.config.js`.

Client components and services should use relative API paths, such as `/api/health`, rather than hardcoded backend URLs.

The Vite proxy is used for local development only. Production deployment will use the agreed same-origin architecture.

### Terminal 2 — Client

```powershell
npm --prefix client run dev
```

Client URL: http://localhost:5173

Keep both terminals running during development.

The client sends relative `/api` requests through the Vite development proxy.

If Vite starts on a different port, check whether port 5173 is already in use and update `CLIENT_URL` to reflect the actual client origin.

`CLIENT_URL` is reserved for future authentication and request-origin validation. It is not currently used by the server to configure CORS.

### Health Check

While the server is running:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

Expected response:

```text
status message
------ -------
ok     Off Course server is running
```

The health endpoint can also be opened in a browser: http://localhost:3000/api/health

## 7. Database and Server Tests

The server includes:

- MongoDB connection configuration.
- A Mongoose `GameProgress` model.
- Default initial progress values.
- Validation of progress fields and level metrics.
- Validation of progress consistency.
- Validation of sequential completed levels.
- Ship state validation.
- A unique `userId` constraint.
- Unit and database integration tests.

### Test Files

```text
server/
└── tests/
    ├── dns-setup.js
    ├── gameProgress.database.test.js
    ├── gameProgress.test.js
    └── progressValidators.test.js
```

### Run Unit and Model Tests

Run from the `server` directory:

```powershell
npm test
```

This runs the validator and model tests without requiring a MongoDB connection.

### Run All Server Tests

```powershell
npm run test:all
```

This runs the unit, model and MongoDB integration tests.

If the default DNS resolver cannot resolve MongoDB Atlas SRV records, and the workaround is permitted by the network policy, use:

```powershell
npm run test:all:dns
```

### Run Database Tests Only

```powershell
npm run test:db
```

With the optional DNS workaround:

```powershell
npm run test:db:dns
```

Database tests use `MONGODB_TEST_URI`, not `MONGODB_URI`.

A valid connection string pointing to the dedicated `off_course_test` database is required.

### Run Model Tests Only

```powershell
npm run test:model
```

### Run Validator Tests Only

```powershell
npm run test:validators
```

### DNS Configuration in Restricted Networks

Some organizational networks restrict DNS SRV queries required by MongoDB Atlas.

The `tests/dns-setup.js` file configures a DNS resolver for the Node.js test process. It is a local workaround when the network's default DNS resolver cannot resolve MongoDB Atlas SRV records.

Important:

- This workaround applies only to the Node.js process that imports the file.
- It does not permanently change Windows DNS settings.
- It does not automatically configure DNS for `npm run dev`.
- Use this workaround only where permitted by the organization's network policy.
- Do not add this test-specific DNS configuration to production server startup.

If DNS resolution fails, use an organization-approved DNS configuration or another network where MongoDB Atlas DNS resolution is available.

## 8. Available Scripts

| Command | Description |
|---|---|
| `npm --prefix client ci` | Install client dependencies |
| `npm --prefix server ci` | Install server dependencies |
| `npm --prefix client run dev` | Start the client development server |
| `npm --prefix client run build` | Build the client for production |
| `npm --prefix client run lint` | Run ESLint |
| `npm --prefix client run preview` | Preview the production build |
| `npm --prefix server run dev` | Start the server with Nodemon |
| `npm --prefix server start` | Start the server with Node.js |
| `npm --prefix client audit` | Check client dependencies |
| `npm --prefix server audit` | Check server dependencies |

## 9. Project Structure

```text
client/
├── public/
│   └── assets/
│       ├── audio/
│       ├── maps/
│       ├── sprites/
│       └── tilesets/
├── src/
│   ├── components/
│   ├── context/
│   ├── game/
│   │   ├── config/
│   │   ├── entities/
│   │   ├── scenes/
│   │   │   ├── BootScene.js
│   │   │   ├── CaveScene.js
│   │   │   ├── FortressScene.js
│   │   │   ├── PreloadScene.js
│   │   │   ├── SeaScene.js
│   │   │   ├── ShipRepairScene.js
│   │   │   └── TownScene.js
│   │   ├── systems/
│   │   └── utils/
│   ├── hooks/
│   ├── pages/
│   ├── services/
│   ├── styles/
│   ├── App.css
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── .gitignore
├── .npmrc
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
├── README.md
└── vite.config.js

server/
├── src/
│   ├── config/
│   │   ├── db.js
│   │   └── gameConstants.js
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   │   └── GameProgress.js
│   ├── routes/
│   ├── services/
│   ├── utils/
│   │   └── progressValidators.js
│   ├── app.js
│   └── server.js
├── tests/
│   ├── dns-setup.js
│   ├── gameProgress.database.test.js
│   ├── gameProgress.test.js
│   └── progressValidators.test.js
├── .env.example
├── .npmrc
├── package.json
└── package-lock.json
```

Empty shared directories are preserved using `.gitkeep` files.

## 10. Game Assets

Game assets are added as needed by each developer according to the assigned issue.

- Use the appropriate shared asset directory.
- Reuse existing shared assets whenever possible.
- Avoid duplicate or unused assets.
- Verify asset licenses before adding files.
- Do not upload the entire external asset collection.

## 11. Development Workflow

- Use GitHub Issues to track tasks.
- Update issue status in GitHub Projects.
- Create task branches from the updated `dev` branch.
- Follow the team's branch naming conventions.
- Use Conventional Commits in the `type(scope): description` format.
- Keep commits focused on a single logical change.
- Open pull requests targeting `dev`.
- Complete code review and relevant checks before merging.
- Do not push directly to `main` or `dev`.
- Close issues according to the team's workflow.

## 12. Dependency Management

- Use the Node.js version specified in `.nvmrc`.
- Use the Node.js and npm versions specified by the project.
- Keep `engine-strict` enabled in the client and server `.npmrc` files.
- Use `npm ci` for reproducible dependency installation.
- Commit `package-lock.json` when intentionally changing dependencies.
- Coordinate dependency changes with the team.
- Never delete `package-lock.json` to solve installation errors without investigating the cause.

## 13. Security Guidelines

- Never commit credentials, passwords, API keys or `.env` files.
- Keep `.env.example` updated with variable names only.
- Do not commit `node_modules` or generated build files.
- Review dependency vulnerabilities before applying updates.
- Avoid unnecessary dependencies and unrelated changes.
- Keep development and test databases separate.
- Do not use test configuration to bypass production authentication, authorization or persistence rules.

## 14. Project Status

### Completed Infrastructure

- Shared repository and directory structure.
- Standardized development environment.
- Client and server dependency setup.
- Basic React and Vite client.
- Basic Express server.
- Environment variable configuration.
- Server health endpoint.
- MongoDB connection configuration.
- `GameProgress` Mongoose model.
- Progress defaults and validation.
- Database integration tests.
- Progress model and validator tests.

### Ongoing Development

- Authentication and user registration.
- Initial progress creation during user registration.
- Shared game and API integration.
- Phaser and React integration.
- Reusable game systems.
- Game levels and mechanics.
- Final integration and deployment.

These features are handled through separate development issues.