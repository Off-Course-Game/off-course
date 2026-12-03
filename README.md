# Off Course

Off Course is a full-stack 2.5D pirate adventure game developed as a collaborative MVP project.

## Technology Stack

### Client
- React 19.3.1
- React Router DOM 7.18.7
- Phaser 4.2.1
- Vite 8.4.1
- ESLint

### Server
- Node.js
- Express 5.3.0
- Mongoose 9.13.1
- CORS 2.8.6
- Dotenv 18.0.10
- Nodemon 3.1.11

### Database
- MongoDB (integration planned)

## Prerequisites

Make sure the following tools are installed:

- Node.js
- npm
- Git
- Visual Studio Code or another code editor

The initial setup was tested using Node.js 22.13.1 and 24.16.0.

## Installation

Clone the repository:

```bash
git clone https://github.com/Off-Course-Game/off-course.git
cd off-course
```

Switch to the shared development branch:

```bash
git switch dev
git pull --ff-only origin dev
```

Install the client and server dependencies from the existing lock files:

```bash
npm --prefix client ci
npm --prefix server ci
```

## Environment Variables

Create a `.env` file inside the `server` directory using `server/.env.example` as a template.

```env
PORT=3000
CLIENT_URL=http://localhost:5173
```

| Variable | Description |
|---|---|
| `PORT` | Express server port |
| `CLIENT_URL` | Allowed client origin for CORS |

Never commit `.env` files or credentials to GitHub.

Update `.env.example` whenever new environment variables are required.

## Running the Project

Open two separate terminals from the project root.

### Terminal 1 — Server

```bash
npm --prefix server run dev
```

Server URL: http://localhost:3000

### Terminal 2 — Client

```bash
npm --prefix client run dev
```

Client URL: http://localhost:5173

Keep both terminals running during development.

## Health Check

Verify that the server is running by opening:

http://localhost:3000/api/health

Expected response:

```json
{
  "status": "ok",
  "message": "Off Course server is running"
}
```

## Available Scripts

| Command | Description |
|---|---|
| `npm --prefix client run dev` | Start the client development server |
| `npm --prefix client run build` | Build the client for production |
| `npm --prefix client run lint` | Run ESLint |
| `npm --prefix client run preview` | Preview the client production build |
| `npm --prefix server run dev` | Start the server with Nodemon |
| `npm --prefix server start` | Start the server with Node.js |

## Project Structure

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
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── docs/
│   ├── specification.md
│   └── technical-specification.md
├── .gitignore
└── README.md
```

## Game Assets

Game assets are added as needed by each developer according to the assigned issue.

- Use the appropriate shared asset directory.
- Reuse existing shared assets whenever possible.
- Avoid duplicate or unused assets.
- Verify asset licenses before adding files to the repository.
- Do not upload the entire external asset collection.

## Development Workflow

- Use GitHub Issues to track tasks.
- Update the issue status in GitHub Projects.
- Create task branches from the updated `dev` branch.
- Follow the team's branch naming conventions.
- Use Conventional Commits in the `type(scope): description` format.
- Keep commits focused on a single logical change.
- Open pull requests targeting `dev`.
- Complete code review and relevant checks before merging.
- Do not push directly to `main`.

## Quality Checks

Run the relevant checks before submitting a pull request:

```bash
npm --prefix client run lint
npm --prefix client run build
npm --prefix client audit
npm --prefix server audit
```

Verify that the client and server start successfully and that the health endpoint returns a valid response.

## Security Guidelines

- Never commit credentials, passwords, API keys or `.env` files.
- Keep `.env.example` updated with variable names only.
- Do not commit `node_modules` or generated build files.
- Review dependency vulnerabilities before applying dependency updates.
- Avoid unnecessary dependencies and unrelated changes.

## Project Status

The project is currently in its initial MVP development stage.

### Completed Infrastructure

- Shared repository and directory structure.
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