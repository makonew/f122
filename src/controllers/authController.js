const authService = require('../services/authService');
const User = require('../models/User');

const validatePassword = (password) => {
  const errors = [];
  
  if (password.length < 8) {
    errors.push('at least 8 characters');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('at least one uppercase letter');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('at least one lowercase letter');
  }
  
  if (!/[0-9]/.test(password)) {
    errors.push('at least one digit');
  }
  
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('at least one special character');
  }
  
  return errors;
};

const showRegister = (req, res) => {
  if (req.user) {
    return res.redirect('/');
  }

  const error = req.flash('error');
  const success = req.flash('success');

  res.render('pages/register', {
    title: 'Register',
    error: error.length > 0 ? error[0] : null,
    success: success.length > 0 ? success[0] : null,
    user: null
  });
};

const register = async (req, res) => {
  try {
    const { username, email, password, confirmPassword } = req.body;

    if (!username || !email || !password || !confirmPassword) {
      req.flash('error', 'All fields are required');
      return res.status(400).redirect('/auth/register');
    }

    if (password !== confirmPassword) {
      req.flash('error', 'Passwords do not match');
      return res.status(400).redirect('/auth/register');
    }

    const passwordErrors = validatePassword(password);
    if (passwordErrors.length > 0) {
      req.flash('error', 'Password must contain: ' + passwordErrors.join(', '));
      return res.status(400).redirect('/auth/register');
    }

    const user = await authService.registerUser({ username, email, password });

    const token = authService.generateAuthToken(user);
    authService.setTokenCookie(res, token);

    req.flash('success', 'Registration successful! Welcome to our platform.');

    res.redirect('/');
  } catch (error) {
    if (error.message === 'Email already registered') {
      req.flash('error', 'This email is already registered. Please use a different email.');
      return res.status(409).redirect('/auth/register');
    } else if (error.message === 'Username already taken') {
      req.flash('error', 'This username is already taken. Please choose a different one.');
      return res.status(409).redirect('/auth/register');
    } else {
      req.flash('error', 'Registration failed. Please try again.');
      return res.status(500).redirect('/auth/register');
    }
  }
};

const showLogin = (req, res) => {
  if (req.user) {
    return res.redirect('/');
  }

  const error = req.flash('error');
  const success = req.flash('success');

  res.render('pages/login', {
    title: 'Login',
    error: error.length > 0 ? error[0] : null,
    success: success.length > 0 ? success[0] : null,
    user: null
  });
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      req.flash('error', 'Email/username and password are required');
      return res.status(400).redirect('/auth/login');
    }

    const { user, token } = await authService.loginUser({ email, password });
    authService.setTokenCookie(res, token);

    req.flash('success', 'Login successful! Welcome back.');

    res.redirect('/');
  } catch (error) {
    if (error.message === 'Invalid email or password') {
      req.flash('error', 'Invalid email/username or password. Please try again.');
      return res.status(401).redirect('/auth/login');
    } else {
      req.flash('error', 'Login failed. Please try again.');
      return res.status(500).redirect('/auth/login');
    }
  }
};

const logout = (req, res) => {
  try {
    const token = authService.extractToken(req);

    authService.logoutUser(token);

    authService.clearTokenCookie(res);

    req.user = null;

    req.flash('success', 'You have been logged out successfully.');

    res.redirect('/');
  } catch (error) {
    authService.clearTokenCookie(res);
    req.flash('success', 'You have been logged out successfully.');
    res.redirect('/');
  }
};

const showDashboard = async (req, res) => {
  res.render('pages/dashboard', {
    title: 'Dashboard',
    description: 'Dashboard',
    user: req.user
  });
};

const showEditProfile = async (req, res) => {
  res.render('pages/edit-profile', {
    title: 'Edit Profile',
    description: 'Edit your profile information',
    user: req.user,
    errors: []
  });
};

const updateProfile = async (req, res) => {
  const { username, email } = req.body;
  try {
    const existingUser = await User.findOne({
      $or: [{ email }, { username }],
      _id: { $ne: req.user._id }
    });

    if (existingUser) {
      return res.render('pages/edit-profile', {
        title: 'Edit Profile',
        user: req.user,
        errors: [{ msg: 'Email or username already in use' }]
      });
    }

    await User.findByIdAndUpdate(req.user._id, { username, email });
    req.user.username = username;
    req.user.email = email;

    res.redirect('/dashboard');
  } catch (err) {
    res.render('pages/edit-profile', {
      title: 'Edit Profile',
      user: req.user,
      errors: [{ msg: 'Error updating profile' }]
    });
  }
};

const authMiddleware = async (req, res, next) => {
  try {
    const user = await authService.authenticateRequest(req);

    if (user) {
      req.user = user;
    }

    next();
  } catch (error) {
    authService.clearTokenCookie(res);
    req.user = null;
    next();
  }
};

const requireAuth = (req, res, next) => {
  if (!req.user) {
    req.flash('error', 'Please log in to access this page');
    return res.status(401).redirect('/auth/login');
  }
  next();
};

module.exports = {
  showRegister,
  register,
  showLogin,
  login,
  logout,
  showDashboard,
  showEditProfile,
  updateProfile,
  authMiddleware,
  requireAuth
};
