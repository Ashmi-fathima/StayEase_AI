# StayEase AI – Smart Hotel Check-In & Operations Platform

StayEase AI is a smart hospitality platform designed to simplify hotel check-in and daily hotel operations. It provides separate Guest and Admin interfaces, allowing guests to manage their stay while hotel staff manage rooms, reservations, housekeeping, and service requests.

The application combines a cross-platform frontend with a backend-for-frontend (BFF), multiple databases, event streaming, real-time communication, caching, and monitoring.

## Key Features

### Guest Portal
- Explore the hotel interface and room information.
- Find booking details.
- Complete the guest check-in workflow.
- Access a simulated digital room key when the room is ready.
- Submit and track service requests.

### Admin Portal
- View the hotel operations dashboard.
- Create and manage reservations.
- View and manage room information and availability.
- Manage housekeeping tasks and room cleaning status.
- Track guest service and maintenance requests.

### Backend and Real-Time Features
- REST APIs using Node.js and Express.
- Backend-for-Frontend (BFF) architecture.
- PostgreSQL for structured hotel data.
- MongoDB for guest activity data.
- RabbitMQ for event messaging.
- PostgreSQL outbox and change-event handling.
- Socket.IO for real-time communication.
- 10-second in-memory response caching.
- Cache invalidation when relevant events are processed.

### Monitoring and Security
- Backend health-check endpoint.
- Request and response-time metrics.
- Monitoring dashboard.
- Error and performance alert conditions.
- GitHub Actions workflows.
- CodeQL and Semgrep security scanning.
- Gitleaks and Trivy security checks.

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React Native, Expo |
| Backend | Node.js, Express.js, TypeScript |
| API Architecture | REST API, BFF |
| Database | PostgreSQL, MongoDB |
| Event Messaging | RabbitMQ |
| Real-Time Communication | Socket.IO |
| Caching | In-memory response cache |
| Containerization | Docker, Docker Compose |
| Code Quality and Security | GitHub Actions, CodeQL, Semgrep, Gitleaks, Trivy |

## System Architecture

The application uses a modular frontend with Guest and Admin portals. Both communicate with the backend through the BFF REST API.

The backend connects to PostgreSQL and MongoDB for data storage. RabbitMQ handles event messaging, while Socket.IO supports real-time updates to connected clients.

A response cache helps reduce repeated database queries, and monitoring endpoints provide information about backend health and performance.

## Project Structure

```text
StayEase_AI/
│
├── stayease/                 # Expo frontend application
│
├── backend/                  # Node.js and Express backend
│   ├── src/
│   ├── package.json
│   └── ...
│
├── docker-compose.yml         # RabbitMQ container setup
│
└── README.md
```

## Running the Project Locally

### Prerequisites

- Node.js and npm
- Docker
- PostgreSQL database
- MongoDB connection
- RabbitMQ

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd StayEase_AI
```

### 2. Configure environment variables

Create a `.env` file inside the `backend` directory.

Configure the following variables with your own connection details:

```env
DATABASE_URL=your_postgresql_connection_string
MONGODB_URI=your_mongodb_connection_string
RABBITMQ_URL=your_rabbitmq_connection_string
```

Do not upload your actual `.env` file or database credentials to GitHub.

### 3. Start RabbitMQ

From the project root:

```bash
docker compose up -d rabbitmq
```

Check the RabbitMQ container:

```bash
docker exec stayease-rabbitmq rabbitmq-diagnostics -q ping
```

### 4. Start the backend

Open a terminal:

```bash
cd backend
npm install
npm run dev
```

The backend runs on port `4000`.

### 5. Start the frontend

Open another terminal:

```bash
cd stayease
npm install
npx expo start --web --port 8081
```

Open the frontend using the local or forwarded address shown by Expo.

Keep RabbitMQ, the backend, and the frontend running while testing the application.

## Backend Endpoints

| Endpoint | Purpose |
|---|---|
| `/api/health` | Checks backend and database health |
| `/api/metrics` | Provides backend performance metrics |
| `/dashboard` | Displays the monitoring dashboard |
| `/api/bookings` | Retrieves booking information |

## Caching Demonstration

StayEase AI uses a 10-second in-memory response cache.

- First request: data is fetched from the backend data source and cached.
- Repeated request within the cache duration: cached response is returned.
- Cache invalidation: relevant processed events clear the cache.

The cache response can be checked using the `X-Cache` response header:

- `MISS` – Data was not found in the cache.
- `HIT` – Data was returned from the cache.

## Security and Code Quality

The repository includes automated GitHub workflows for code quality and security checks, including:

- GitHub Actions
- CodeQL
- Semgrep
- Gitleaks
- Trivy

These checks help identify code issues, security weaknesses, exposed secrets, and vulnerable dependencies.

## Future Enhancements

- Role-based authentication and authorization.
- Shared distributed caching.
- Kubernetes-based deployment.
- Multi-region availability and scaling.
- Advanced AI-powered housekeeping prioritization.
- AI-based guest assistance.
- Integration with legacy hotel management systems.

## Project Goal

The goal of StayEase AI is to create a smoother hotel experience by connecting guest services and hotel operations through a single platform.

