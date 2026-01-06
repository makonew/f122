const jwt = require('jsonwebtoken');
const User = require('../models/User');

const tokenBlacklist = new Set();

const getJwtConfig = () => {
  const secret = process.env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN || '24h';
  const cookieExpiresIn = parseInt(process.env.JWT_COOKIE_EXPIRES_IN) || 24;

  if (!secret) {
    throw new Error('JWT_SECRET is not defined in environment variables');
  }

  return { secret, expiresIn, cookieExpiresIn };
};

const generateToken = (payload, secret, expiresIn) => {
  return jwt.sign(payload, secret, {
    expiresIn,
    algorithm: 'HS256'
  });
};

const generateAuthToken = (user) => {
  const { secret, expiresIn } = getJwtConfig();

  return generateToken(
    {
      id: user._id,
      username: user.username,
      email: user.email
    },
    secret,
    expiresIn
  );
};

const verifyToken = (token, secret) => {
  try {
    return jwt.verify(token, secret);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Token has expired');
    } else if (error.name === 'JsonWebTokenError') {
      throw new Error('Invalid token');
    }
    throw error;
  }
};

const decodeToken = (token) => {
  try {
    return jwt.decode(token);
  } catch (error) {
    return null;
  }
};

const setTokenCookie = (res, token) => {
  const { cookieExpiresIn } = getJwtConfig();

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: cookieExpiresIn * 60 * 60 * 1000,
    path: '/'
  });
};

const clearTokenCookie = (res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/'
  });
};

const getTokenFromCookie = (req) => {
  return req.cookies?.token || null;
};

const getTokenFromHeader = (req) => {
  const authHeader = req.headers?.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  return authHeader.split(' ')[1];
};

const extractToken = (req) => {
  const cookieToken = getTokenFromCookie(req);
  if (cookieToken) return cookieToken;

  return getTokenFromHeader(req);
};

const registerUser = async (userData) => {
  const { username, email, password } = userData;

  const existingUser = await User.findOne({
    $or: [{ email }, { username }]
  });

  if (existingUser) {
    if (existingUser.email === email) {
      throw new Error('Email already registered');
    }
    throw new Error('Username already taken');
  }

  const user = await User.create({
    username,
    email,
    password
  });

  return user.toJSON();
};

const loginUser = async (credentials) => {
  const { email, password } = credentials;

  const user = await User.findByEmailWithPassword(email);
  if (!user) {
    throw new Error('Invalid email or password');
  }

  const isMatch = await user.comparePassword(password);

  if (!isMatch) {
    throw new Error('Invalid email or password');
  }

  const token = generateAuthToken(user);

  const userData = user.toJSON();
  return { user: userData, token };
};

const getUserById = async (id) => {
  try {
    const user = await User.findById(id);
    return user ? user.toJSON() : null;
  } catch (error) {
    return null;
  }
};

const getUserByEmail = async (email) => {
  try {
    const user = await User.findOne({ email });
    return user ? user.toJSON() : null;
  } catch (error) {
    return null;
  }
};

const blacklistToken = (token) => {
  tokenBlacklist.add(token);
};

const isTokenBlacklisted = (token) => {
  return tokenBlacklist.has(token);
};

const verifyTokenWithBlacklist = (token) => {
  if (isTokenBlacklisted(token)) {
    throw new Error('Token has been revoked');
  }

  const { secret } = getJwtConfig();
  return verifyToken(token, secret);
};

const logoutUser = (token) => {
  if (token) {
    blacklistToken(token);
  }
};

const authenticateRequest = async (req) => {
  const token = extractToken(req);

  if (!token) {
    return null;
  }

  try {
    const decoded = verifyTokenWithBlacklist(token);
    const user = await getUserById(decoded.id);
    return user;
  } catch (error) {
    return null;
  }
};

const protect = async (req, res, next) => {
  try {
    const user = await authenticateRequest(req);

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Not authorized to access this route'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: 'Server error during authentication'
    });
  }
};

module.exports = {
  generateToken,
  generateAuthToken,
  verifyToken,
  decodeToken,
  setTokenCookie,
  clearTokenCookie,
  getTokenFromCookie,
  getTokenFromHeader,
  extractToken,
  registerUser,
  loginUser,
  getUserById,
  getUserByEmail,
  blacklistToken,
  isTokenBlacklisted,
  verifyTokenWithBlacklist,
  logoutUser,
  authenticateRequest,
  protect,
  getJwtConfig
};
