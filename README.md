# SprintBoard

A full-stack project management application inspired by tools like Jira and Linear.

SprintBoard is a personal portfolio project built to practise and demonstrate full-stack software engineering skills, including frontend development, backend API design, database management and application architecture.

The goal is to create an application where users can organise projects, create and manage tasks, and track their progress.

> **Project status:** Work in progress.

## Features

### Projects
- Create new projects.
- View a list of existing projects.
- Open individual project workspaces.
- Store project names and descriptions.

### Tasks
- Create tasks within a project.
- Edit task titles, descriptions and priorities.
- Delete tasks with a confirmation prompt.
- Change task status.
- Assign priorities to tasks.

### Task management
Tasks currently support the following statuses:

- Backlog
- To Do
- In Progress
- Done

Tasks also support four priority levels:

- Low
- Medium
- High
- Urgent

## Tech Stack

### Frontend
- **React** – Building the user interface using reusable components.
- **Vite** – Frontend development server and build tool.
- **React Router** – Client-side routing and navigation.
- **CSS** – Styling and responsive layouts.
- **ESLint** – Code quality and linting.

### Backend
- **Node.js** – JavaScript runtime for the backend.
- **Express** – Building the REST API.
- **TypeScript** – Type-safe backend development.
- **tsx** – Running TypeScript during development.
- **Zod** – Request validation and data validation.
- **pg** – PostgreSQL database client.
- **dotenv** – Loading environment variables.
- **CORS** – Handling cross-origin requests.

### Database and development tools
- **PostgreSQL** – Relational database for storing application data.
- **Docker** – Running PostgreSQL in a container.
- **npm** – Package management and scripts.
- **nvm** – Managing Node.js versions.
- **Git & GitHub** – Version control and source code hosting.

## Project Structure

The project is organised into separate frontend and backend applications.

```text
sprintboard/
│
├── client/
│   ├── src/
│   │   ├── pages/
│   │   ├── api.ts
│   │   ├── App.tsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── db/
│   │   ├── routes/
│   │   └── index.ts
│   ├── migrations/
│   ├── .env
│   └── package.json
│
├── docker-compose.yml
└── README.md
```

## Getting Started

Follow these instructions to run SprintBoard locally.

### Prerequisites

Make sure you have the following installed:

- Node.js
- npm
- nvm (optional, but recommended)
- Docker and Docker Compose
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Maxmemixx/sprintboard.git
cd sprintboard
```

### 2. Start the PostgreSQL database

Start the database using Docker Compose:

```bash
docker compose up -d
```

Check that the container is running:

```bash
docker compose ps
```

### 3. Configure the backend

Navigate to the server directory:

```bash
cd server
```

Install dependencies:

```bash
npm install
```

Create a `.env` file in the `server` directory:

```env
DATABASE_URL=postgresql://sprintboard:local_dev_password@127.0.0.1:5433/sprintboard
PORT=3000
```

Run the database migrations:

```bash
npm run migrate
```

Start the backend development server using the development script defined in `server/package.json`:

```bash
npm run dev
```

The API should be available at:

`http://localhost:3000`

You can check the API health endpoint at:

`http://localhost:3000/api/health`

### 4. Configure the frontend

Open a second terminal and navigate to the client directory:

```bash
cd client
```

Install dependencies:

```bash
npm install
```

Create a `.env` file in the `client` directory:

```env
VITE_API_URL=http://localhost:3000
```

Start the frontend development server:

```bash
npm run dev
```

Vite will display the local URL in your terminal. Open that URL in your browser.

## Database

SprintBoard uses PostgreSQL as its relational database.

The database schema currently includes the following tables:

- `users`
- `projects`
- `project_members`
- `tasks`
- `comments`

Database changes are managed through SQL migration files located in:

`server/migrations/`

To apply pending migrations:

```bash
cd server
npm run migrate
```

## API Overview

The backend exposes a REST API for managing projects and tasks.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check API health |
| GET | `/api/projects` | Retrieve projects |
| GET | `/api/projects/:projectId` | Retrieve a project |
| POST | `/api/projects` | Create a project |
| GET | `/api/projects/:projectId/tasks` | Retrieve project tasks |
| POST | `/api/projects/:projectId/tasks` | Create a task |
| PATCH | `/api/projects/:projectId/tasks/:taskId` | Update a task |
| DELETE | `/api/projects/:projectId/tasks/:taskId` | Delete a task |

## Current Limitations

SprintBoard is still under development.

Some planned functionality has not yet been implemented:

- User registration and authentication.
- User-specific project access and authorisation.
- Project member management.
- Task assignment to users.
- Task comments.
- Kanban board interface.
- Automated testing.
- Production deployment.

The current development setup uses a temporary development user. Authentication and proper access control are planned before the application is considered complete.

## Learning Goals

This project is being developed to gain practical experience with:

- Full-stack application development.
- Building and consuming REST APIs.
- Relational database design and SQL.
- TypeScript across frontend and backend applications.
- React component architecture and state management.
- Backend validation and error handling.
- Docker-based development environments.
- Git workflows and version control.
- Testing and deployment.
