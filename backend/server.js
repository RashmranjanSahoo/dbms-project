// ============================================================
// backend/server.js
// Main entry point for the Express backend server
// ============================================================

require('dotenv').config(); // Load .env variables first

const express   = require('express');
const cors      = require('cors');
const path      = require('path');

// Import route handlers
const authRoutes         = require('./routes/auth');
const bookRoutes         = require('./routes/books');
const transactionRoutes  = require('./routes/transactions');

const app  = express();
const PORT = process.env.PORT || 3000;

// ============================================================
// Middleware
// ============================================================

// Allow requests from the frontend (CORS)
app.use(cors({
    origin: '*', // In production, restrict this to your domain
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Parse incoming JSON request bodies
app.use(express.json());

// Parse URL-encoded form data
app.use(express.urlencoded({ extended: true }));

// Serve frontend static files from the /frontend folder
app.use(express.static(path.join(__dirname, '../frontend')));

// ============================================================
// API Routes
// ============================================================

// Auth routes   → /api/auth/login, /api/auth/register
app.use('/api/auth', authRoutes);

// Book routes   → /api/books
app.use('/api/books', bookRoutes);

// Transaction routes → /api/transactions
app.use('/api/transactions', transactionRoutes);

// ============================================================
// Root route — serves the frontend
// ============================================================
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ============================================================
// 404 Handler — for unknown API routes
// ============================================================
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// ============================================================
// Global Error Handler
// ============================================================
app.use((err, req, res, next) => {
    console.error('🔥 Server Error:', err.stack);
    res.status(500).json({ error: 'Internal server error' });
});

// ============================================================
// Start the server
// ============================================================
app.listen(PORT, () => {
    console.log(`🚀 Library server running at http://localhost:${PORT}`);
});