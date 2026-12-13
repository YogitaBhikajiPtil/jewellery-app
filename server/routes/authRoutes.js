const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Staff = require('../models/Staff');

const router = express.Router();

// POST /api/auth/login - Log in an existing staff user (no public sign-up)
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const cleanUsername = username.trim();
    const staff = await Staff.findOne({ where: { username: cleanUsername } });
    if (!staff) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const passwordMatches = await bcrypt.compare(password, staff.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      console.error('JWT_SECRET is missing from server/.env');
      return res.status(500).json({ error: 'Server authentication is not configured' });
    }

    const token = jwt.sign(
      { staffId: staff.id, username: staff.username },
      secret,
      { expiresIn: '7d' }
    );

    return res.json({
      token,
      staff: {
        id: staff.id,
        username: staff.username,
      },
    });
  } catch (error) {
    console.error('Error during staff login:', error);
    return res.status(500).json({ error: 'Something went wrong while logging in' });
  }
});

module.exports = router;
