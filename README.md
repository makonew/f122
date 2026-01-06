Auction platform
================

Auction platform is web application that allows users to create auctions and bid on actions of others.

# Installation

## Prerequisites
- Node.js  (v22 or higher)
- MongoDB (local or Atlas connection)

## Setup

Use docker (read docker.txt for more information) OR

1. **Clone the repository**
   ```
   git clone <repository-url>
   cd projekt-semestralny
    ```

2. Install dependencies
    ```
    npm install
    ```

3. Craete a .env file in the root directory with the following content:
    ```
    PORT=3000
    MONGODB_URI=mongodb://localhost:27017/auction-platform
    JWT_SECRET=your-super-secret-jwt-key
    SESSION_SECRET=your-session-secret
    ```
4. Start MongoDB 

5. Run the application
    ```
    # Development mode (with auto-restart)
    npm run dev

    # Production mode
    npm start
    ```
6. Access the application at http://localhost:3000

# Available Scripts
    npm run dev - Start with nodemon for development
    npm start - Start production server

# Endpoints

> **Note:** This application uses server-side rendering with EJS views. All routes render EJS templates. Some routes require authentication via the `requireAuth` middleware.

## Index Routes (/)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Home page (render `home.ejs`) |
| GET | `/404` | Not Found page (render `404.ejs`) |

## Auth Routes (/auth)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/auth/register` | Render registration page |
| POST | `/auth/register` | Handle registration |
| GET | `/auth/login` | Render login page |
| POST | `/auth/login` | Handle login |
| POST | `/auth/logout` | Handle logout |
| GET | `/auth/profile/:username` | Render user profile |
| PUT | `/auth/profile/:username` | Update user profile |

## Auction Routes (/auctions)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/auctions` | List all auctions |
| GET | `/auctions/create` | Render create auction form (requires auth) |
| POST | `/auctions/create` | Create new auction (requires auth) |
| GET | `/auctions/:id` | View auction details |
| POST | `/auctions/:id/bid` | Place a bid on auction (requires auth) |
| GET | `/auctions/:id/edit` | Render edit auction form (requires auth) |
| PUT | `/auctions/:id/edit` | Update auction (requires auth) |
| DELETE | `/auctions/:id` | Delete auction (requires auth) |

## Dashboard Routes (/)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/dashboard` | User dashboard (requires auth) |

This project uses expressJS with EJS for views, for complete list of dependencies and used packages check package.json.

# Author
Michał Paryż

## License
[MIT](https://choosealicense.com/licenses/mit/)