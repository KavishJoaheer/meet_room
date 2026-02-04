const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

/*
 * Local auth API – email/password + JWT (stateless). No sessions.
 *
 * Example payloads:
 *
 * POST /api/auth/register
 *   Request:  { "email": "jane@example.com", "name": "Jane Doe", "password": "secret123" }
 *   Response: 201 { "token": "<jwt>", "user": { "id", "email", "name", "role": "user" } }
 *   Errors:   400 validation, 409 "User already exists"
 *
 * POST /api/auth/login
 *   Request:  { "email": "jane@example.com", "password": "secret123" }
 *   Response: 200 { "token": "<jwt>", "user": { "id", "email", "name", "role" } }
 *   Errors:   400 validation, 401 "Invalid email or password" (or no password_hash)
 *
 * GET /api/auth/me
 *   Headers:  Authorization: Bearer <token>
 *   Response: 200 { "id", "email", "name", "role" }
 *   Errors:   401 "No token provided" | "Invalid or expired token", 404 "User not found"
 */

// Login endpoint
router.post('/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  async (req, res) => {
    console.log('[LOGIN] Request received');
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        console.log('[LOGIN] Validation errors:', JSON.stringify(errors.array(), null, 2));
        return res.status(400).json({ errors: errors.array() });
      }

      const { email, password } = req.body;
      console.log('[LOGIN] Attempting login for email:', email);
      console.log('[LOGIN] Password length:', password ? password.length : 'null');
      console.log('[LOGIN] Password has space:', password ? password.includes(' ') : 'null');

      // Get user by email
      console.log('[LOGIN] Looking up user by email...');
      const user = await User.getByEmail(email);
      if (!user) {
        console.log('[LOGIN] ❌ User not found for email:', email);
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      console.log('[LOGIN] ✅ User found:', { id: user.id, email: user.email, name: user.name, role: user.role });

      // Check if user has password (for existing users without password)
      if (!user.password_hash) {
        console.log('[LOGIN] ❌ User has no password_hash set');
        return res.status(401).json({ 
          error: 'Account not set up. Please contact administrator.' 
        });
      }
      console.log('[LOGIN] ✅ User has password_hash (length:', user.password_hash ? user.password_hash.length : 'null', ')');

      // Verify password
      console.log('[LOGIN] Comparing password with bcrypt...');
      const isValidPassword = await bcrypt.compare(password, user.password_hash);
      console.log('[LOGIN] Password comparison result:', isValidPassword);
      if (!isValidPassword) {
        console.log('[LOGIN] ❌ Password mismatch');
        console.log('[LOGIN] Debug: Provided password:', JSON.stringify(password));
        console.log('[LOGIN] Debug: Stored hash starts with:', user.password_hash ? user.password_hash.substring(0, 20) + '...' : 'null');
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      console.log('[LOGIN] ✅ Password verified successfully');

      // Generate JWT token
      console.log('[LOGIN] Generating JWT token...');
      const token = jwt.sign(
        {
          id: user.id,
          email: user.email,
          role: user.role || 'user',
          name: user.name
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
      );
      console.log('[LOGIN] ✅ Token generated successfully');

      console.log('[LOGIN] ✅ Login successful for user:', user.email);
      res.json({
        token,
        user: User.toSafe(user)
      });
    } catch (error) {
      console.error('[LOGIN] ❌ ERROR during login:');
      console.error('[LOGIN] Error message:', error.message);
      console.error('[LOGIN] Error stack:', error.stack);
      console.error('[LOGIN] Full error object:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
      res.status(500).json({ error: 'Login failed' });
    }
  }
);

// Register endpoint (for initial setup or admin use)
router.post('/register',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('name').notEmpty().withMessage('Name is required'),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { email, password, name } = req.body;

      // Check if user already exists
      const existingUser = await User.getByEmail(email);
      if (existingUser) {
        return res.status(409).json({ error: 'User already exists' });
      }

      // Hash password with bcrypt
      const passwordHash = await bcrypt.hash(password, 10);

      // Create user – role is always 'user' for self-registration
      const user = await User.create({
        email,
        name,
        password_hash: passwordHash,
        role: 'user'
      });

      // Generate JWT token
      const token = jwt.sign(
        {
          id: user.id,
          email: user.email,
          role: user.role || 'user',
          name: user.name
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
      );

      res.status(201).json({
        token,
        user: User.toSafe(user)
      });
    } catch (error) {
      console.error('Error during registration:', error);
      res.status(500).json({ error: 'Registration failed' });
    }
  }
);

// Get current user info
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    
    const user = await User.getById(decoded.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(User.toSafe(user));
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
});

module.exports = router;
