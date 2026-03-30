// ============================================================
// backend/routes/auth.js
// Handles admin/student Login and Registration
// ============================================================

const express   = require('express');
const bcrypt    = require('bcrypt');
const jwt       = require('jsonwebtoken');
const db        = require('../db');

const router    = express.Router();
const SALT_ROUNDS = 10; // bcrypt hashing strength

// ============================================================
// Middleware: Verify JWT Token
// Used to protect routes that require login
// ============================================================
function verifyToken(req, res, next) {
    const authHeader = req.headers['authorization'];

    // Token format: "Bearer <token>"
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded; // attach user info to request
        next();
    } catch (err) {
        return res.status(403).json({ error: 'Invalid or expired token.' });
    }
}

// ============================================================
// Middleware: Restrict to Admin only
// ============================================================
function isAdmin(req, res, next) {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied. Admins only.' });
    }
    next();
}

// ============================================================
// POST /api/auth/register
// Register a new user (admin or student)
// ============================================================
router.post('/register', async (req, res) => {
    const { name, email, password, role } = req.body;

    // Basic validation
    if (!name || !email || !password) {
        return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    try {
        // Check if email already exists
        const [existing] = await db.query(
            'SELECT id FROM users WHERE email = ?', [email]
        );

        if (existing.length > 0) {
            return res.status(409).json({ error: 'Email already registered.' });
        }

        // Hash the password before storing
        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        // Insert new user into DB
        const [result] = await db.query(
            'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
            [name, email, hashedPassword, role || 'student']
        );

        res.status(201).json({
            message: 'User registered successfully.',
            userId: result.insertId
        });

    } catch (err) {
        console.error('Register error:', err.message);
        res.status(500).json({ error: 'Server error during registration.' });
    }
});

// ============================================================
// POST /api/auth/login
// Login and receive a JWT token
// ============================================================
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    // Basic validation
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
    }

    try {
        // Find user by email
        const [rows] = await db.query(
            'SELECT * FROM users WHERE email = ?', [email]
        );

        if (rows.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const user = rows[0];

        // Compare entered password with stored hash
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        // Generate JWT token (expires in 8 hours)
        const token = jwt.sign(
            {
                id:    user.id,
                name:  user.name,
                email: user.email,
                role:  user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: '8h' }
        );

        res.status(200).json({
            message: 'Login successful.',
            token,
            user: {
                id:    user.id,
                name:  user.name,
                email: user.email,
                role:  user.role
            }
        });

    } catch (err) {
        console.error('Login error:', err.message);
        res.status(500).json({ error: 'Server error during login.' });
    }
});

// ============================================================
// GET /api/auth/me
// Get currently logged-in user's profile (protected route)
// ============================================================
router.get('/me', verifyToken, async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT id, name, email, role, created_at FROM users WHERE id = ?',
            [req.user.id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }

        res.status(200).json({ user: rows[0] });

    } catch (err) {
        console.error('Profile fetch error:', err.message);
        res.status(500).json({ error: 'Server error fetching profile.' });
    }
});

// GET /api/auth/users — Admin only (add this to auth.js)
router.get('/users', verifyToken, isAdmin, async (req, res) => {
    const [users] = await db.query(
        'SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC'
    );
    res.status(200).json({ users });
});

// Export router and middleware for use in other route files
module.exports = router;
module.exports.verifyToken = verifyToken;
module.exports.isAdmin     = isAdmin;