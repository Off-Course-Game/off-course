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
| CORS | 2.8.6 |
| Dotenv | 18.0.10 |
| Nodemon | 3.1.11 |

MongoDB integration is planned for a separate development task.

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

Required Node.js and npm versions:

```text
v24.16.0
11.13.0
```

If these versions are already installed, skip the Node.js installation step.

### Install Node.js — Windows x64

For standard Windows installations, run the following PowerShell commands:

```powershell
$installer = "$env:TEMP\node-v24.16.0-x64.msi"

Invoke-WebRequest -Uri "https://nodejs.org/dist/v24.16.0/node-v24.16.0-x64.msi" -OutFile $installer

Start-Process msiexec.exe -ArgumentList "/i `"$installer`"" -Wait
```

Complete the installation wizard.

If you use a Node.js version manager such as NVM for Windows, use the version manager instead:

```powershell
nvm install 24.16.0
nvm use 24.16.0
```

Close Visual Studio Code completely and reopen it.

Verify the installed versions:

```powershell
node -v
npm -v
```

Node.js 24.16.0 includes npm 11.13.0.

If Node.js is correct but the npm version is different, run:

```powershell
npm install -g npm@11.13.0
```

Verify both versions again before continuing.

Do not install the latest Node.js or npm version automatically. Use the versions specified by the project.

## 2. Clone or Synchronize the Repository

### First-Time Setup

If you do not have a local copy of the project:

```powershell
git clone https://github.com/Off-Course-Game/off-course.git
cd off-course
git switch dev
git pull --ff-only origin dev
```

### Existing Repository

If the project is already cloned, open the project root and run:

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

From the project root, run:

```powershell
npm --prefix client ci
npm --prefix server ci
```

These commands install the dependency versions recorded in the committed package-lock.json files.

Do not install React, Phaser, Express or other project dependencies individually during initial setup.

Use npm ci when setting up or synchronizing the project.

Do not use npm update or npm audit fix --force without team approval.

## 4. Configure Environment Variables

Create the local server environment file by running the following commands from the project root:

```powershell
if (-not (Test-Path server/.env)) {
    Copy-Item server/.env.example server/.env

    @(
        "PORT=3000"
        "CLIENT_URL=http://localhost:5173"
    ) | Set-Content server/.env -Encoding ascii
}
```

This command creates the environment file only if it does not already exist.

It does not overwrite existing local configuration.

The server/.env file should contain:

```env
PORT=3000
CLIENT_URL=http://localhost:5173
```

| Variable | Description |
|---|---|
| PORT | Express server port |
| CLIENT_URL | Allowed client origin for CORS |

Never commit .env files or credentials to GitHub.

Keep .env.example updated with the names of required environment variables.

## 5. Verify the Development Environment

Run the following commands from the project root:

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

- Node.js version: v24.16.0
- npm version: 11.13.0
- Project dependencies match the committed lock files.
- ESLint completes without errors.
- The client build succeeds.
- Dependency audits are reviewed.
- No unexpected Git changes are introduced.

Report any installation errors or newly reported vulnerabilities to the team.

## 6. Run the Project

Open two separate terminals from the project root.

### Terminal 1 — Server

```powershell
npm --prefix server run dev
```

Server URL:

http://localhost:3000

### Terminal 2 — Client

```powershell
npm --prefix client run dev
```

Client URL:

http://localhost:5173

Keep both terminals running during development.

If Vite starts on a different port, check whether port 5173 is already in use. The CLIENT_URL environment variable must match the actual client origin.

### Terminal 3 — Health Check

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

The health endpoint can also be opened in a browser:

http://localhost:3000/api/health

## 7. Available Scripts

| Command | Description |
|---|---|
| npm --prefix client ci | Install client dependencies |
| npm --prefix server ci | Install server dependencies |
| npm --prefix client run dev | Start the client development server |
| npm --prefix client run build | Build the client for production |
| npm --prefix client run lint | Run ESLint |
| npm --prefix client run preview | Preview the production build |
| npm --prefix server run dev | Start the server with Nodemon |
| npm --prefix server start | Start the server with Node.js |
| npm --prefix client audit | Check client dependencies |
| npm --prefix server audit | Check server dependencies |

## 8. Project Structure

```text
off-course/
├── client/
│   ├── public/
│   │   └── assets/
│   │       ├── audio/
│   │       ├── maps/
│   │       ├── sprites/
│   │       └── tilesets/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── game/
│   │   │   ├── config/
│   │   │   ├── entities/
│   │   │   ├── scenes/
│   │   │   ├── systems/
│   │   │   └── utils/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── styles/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .npmrc
│   ├── index.html
│   ├── vite.config.js
│   ├── eslint.config.js
│   ├── package.json
│   └── package-lock.json
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   └── server.js
│   ├── .npmrc
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── docs/
│   ├── specification.md
│   └── technical-specification.md
├── .nvmrc
├── .gitignore
└── README.md
```

Empty shared directories are preserved using .gitkeep files.

## 9. Game Assets

Game assets are added as needed by each developer according to the assigned issue.

- Use the appropriate shared asset directory.
- Reuse existing shared assets whenever possible.
- Avoid duplicate or unused assets.
- Verify asset licenses before adding files.
- Do not upload the entire external asset collection.

## 10. Development Workflow

- Use GitHub Issues to track tasks.
- Update issue status in GitHub Projects.
- Create task branches from the updated dev branch.
- Follow the team's branch naming conventions.
- Use Conventional Commits in the type(scope): description format.
- Keep commits focused on a single logical change.
- Open pull requests targeting dev.
- Complete code review and relevant checks before merging.
- Do not push directly to main.
- Close issues according to the team's workflow.

## 11. Dependency Management

To maintain a consistent development environment:

- Use the Node.js version specified in .nvmrc.
- Use the Node.js and npm versions specified in package.json.
- Keep engine-strict enabled in the client and server .npmrc files.
- Use npm ci for reproducible dependency installation.
- Commit package-lock.json when intentionally changing dependencies.
- Coordinate dependency changes with the team.
- Never delete package-lock.json to solve installation errors without investigating the cause.

## 12. Security Guidelines

- Never commit credentials, passwords, API keys or .env files.
- Keep .env.example updated with variable names only.
- Do not commit node_modules or generated build files.
- Review dependency vulnerabilities before applying updates.
- Avoid unnecessary dependencies and unrelated changes.

## 13. Project Status

### Completed Infrastructure

- Shared repository and directory structure.
- Standardized development environment.
- Client and server dependency setup.
- Basic React and Vite client.
- Basic Express server.
- Environment variable configuration.
- Server health endpoint.
- Initial lint, build and dependency security checks.

### Upcoming Development

- Shared game and API integration contracts.
- Phaser and React integration.
- Reusable game systems.
- Game levels and mechanics.
- Authentication.
- MongoDB integration.
- Final integration and deployment.

These features are handled through separate development issues.