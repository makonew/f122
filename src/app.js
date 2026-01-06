require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const flash = require('connect-flash');
const methodOverride = require('method-override');
const path = require('path');

const connectDB = require('./config/db');
const mainRouter = require('./routes/mainRouter');
const { authenticateRequest, getJwtConfig } = require('./services/authService');
const authController = require('./controllers/authController');
const app = express();



app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.json({ limit: '10mb' }));
app.use(methodOverride('_method'));
app.use(cookieParser());

app.use(session({
  secret: process.env.SESSION_SECRET || 'default-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000
  }
}));

app.use(flash());

// Make flash messages available to views
app.use((req, res, next) => {
    res.locals.success = req.flash('success');
    res.locals.error = req.flash('error');
    res.locals.validationErrorsFlash = req.flash('validationErrors');
    res.locals.formDataFlash = req.flash('formData');
    next();
});

app.use(async (req, res, next) => {
  try {
    const user = await authenticateRequest(req);

    if (user) {
      res.locals.user = user;
      res.locals.isAuthenticated = true;
    } else {
      res.locals.user = null;
      res.locals.isAuthenticated = false;
    }

    try {
      const jwtConfig = getJwtConfig();
      res.locals.jwtCookieExpiresIn = jwtConfig.cookieExpiresIn;
    } catch (configError) {
      res.locals.jwtCookieExpiresIn = 24;
    }

    next();
  } catch (error) {
    console.error('Auth error:', error.message);
    res.locals.user = null;
    res.locals.isAuthenticated = false;
    next();
  }
});

app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  res.locals.NODE_ENV = process.env.NODE_ENV || 'development';
  next();
});

app.use(authController.authMiddleware)
app.use('/', mainRouter);

app.use((req, res, next) => {
  res.status(404).render('pages/404', {
    title: 'Page Not Found',
    message: 'The page you are looking for does not exist.',
    user: res.locals.user,
    isAuthenticated: res.locals.isAuthenticated
  });
});

app.use((err, req, res, next) => {
  console.error('Error:', err.message);

  const statusCode = err.statusCode || 500;

  res.status(statusCode).render('pages/error', {
    title: 'Error',
    message: process.env.NODE_ENV === 'production'
      ? 'An error occurred. Please try again later.'
      : err.message,
    error: process.env.NODE_ENV === 'development' ? err : {},
    user: res.locals.user,
    isAuthenticated: res.locals.isAuthenticated
  });
});

const startServer = async (port) => {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => {
      console.log(`Server running on http://localhost:${port}`);
      resolve(server);
    });

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use`);
      } else if (error.code === 'EACCES') {
        console.error(`Permission denied for port ${port}`);
      }
      reject(error);
    });
  });
};

const gracefulShutdown = async (server) => {
  console.log('Shutting down...');

  server.close(() => {
    console.log('HTTP server closed');

    mongoose.connection.close(false, () => {
      console.log('MongoDB connection closed');
      process.exit(0);
    });
  });

  setTimeout(() => {
    console.error('Could not close connections in time');
    process.exit(1);
  }, 10000);
};

const startApp = async () => {
  try {
    const PORT = process.env.PORT || 3000;

    console.log('Connecting to MongoDB...');
    await connectDB();
    console.log('MongoDB connected');

    process.env.NODE_ENV = process.env.NODE_ENV || 'development';

    const server = await startServer(PORT);

    server.on('error', (error) => {
      console.error('Server error:', error);
      process.exit(1);
    });

    process.on('SIGTERM', () => gracefulShutdown(server));
    process.on('SIGINT', () => gracefulShutdown(server));

    process.on('unhandledRejection', (reason, promise) => {
      console.error('Unhandled Rejection:', reason);
      gracefulShutdown(server);
    });

    process.on('uncaughtException', (error) => {
      console.error('Uncaught Exception:', error);
      process.exit(1);
    });

  } catch (error) {
    console.error('Failed to start application:', error.message);
    process.exit(1);
  }
};

startApp();

module.exports = app;
