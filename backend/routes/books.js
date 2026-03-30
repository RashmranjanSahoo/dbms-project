// ============================================================
// backend/routes/books.js
// Handles all Book CRUD operations
// GET all, GET one, POST add, PUT update, DELETE remove
// ============================================================

const express                    = require('express');
const db                         = require('../db');
const { verifyToken, isAdmin }   = require('./auth');

const router = express.Router();

// ============================================================
// GET /api/books
// Fetch all books — accessible to all logged-in users
// ============================================================
router.get('/', verifyToken, async (req, res) => {
    try {
        // Optional search by title or author via query param
        // Example: /api/books?search=gatsby
        const search = req.query.search || '';
        const searchParam = `%${search}%`;

        const [books] = await db.query(
            `SELECT 
                id, title, author, isbn,
                quantity, available, created_at
             FROM books
             WHERE title  LIKE ?
                OR author LIKE ?
                OR isbn   LIKE ?
             ORDER BY created_at DESC`,
            [searchParam, searchParam, searchParam]
        );

        res.status(200).json({
            count: books.length,
            books
        });

    } catch (err) {
        console.error('Fetch books error:', err.message);
        res.status(500).json({ error: 'Server error fetching books.' });
    }
});

// ============================================================
// GET /api/books/:id
// Fetch a single book by ID
// ============================================================
router.get('/:id', verifyToken, async (req, res) => {
    const { id } = req.params;

    try {
        const [rows] = await db.query(
            `SELECT 
                id, title, author, isbn,
                quantity, available, created_at
             FROM books
             WHERE id = ?`,
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: 'Book not found.' });
        }

        res.status(200).json({ book: rows[0] });

    } catch (err) {
        console.error('Fetch book error:', err.message);
        res.status(500).json({ error: 'Server error fetching book.' });
    }
});

// ============================================================
// POST /api/books
// Add a new book — Admin only
// ============================================================
router.post('/', verifyToken, isAdmin, async (req, res) => {
    const { title, author, isbn, quantity } = req.body;

    // Validate required fields
    if (!title || !author || !isbn || !quantity) {
        return res.status(400).json({
            error: 'Title, author, ISBN, and quantity are required.'
        });
    }

    // Quantity must be a positive number
    if (quantity < 1) {
        return res.status(400).json({
            error: 'Quantity must be at least 1.'
        });
    }

    try {
        // Check for duplicate ISBN
        const [existing] = await db.query(
            'SELECT id FROM books WHERE isbn = ?', [isbn]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                error: 'A book with this ISBN already exists.'
            });
        }

        // Insert book — available starts equal to quantity
        const [result] = await db.query(
            `INSERT INTO books (title, author, isbn, quantity, available)
             VALUES (?, ?, ?, ?, ?)`,
            [title, author, isbn, quantity, quantity]
        );

        res.status(201).json({
            message: 'Book added successfully.',
            bookId: result.insertId
        });

    } catch (err) {
        console.error('Add book error:', err.message);
        res.status(500).json({ error: 'Server error adding book.' });
    }
});

// ============================================================
// PUT /api/books/:id
// Update book details — Admin only
// ============================================================
router.put('/:id', verifyToken, isAdmin, async (req, res) => {
    const { id }                        = req.params;
    const { title, author, isbn, quantity } = req.body;

    if (!title || !author || !isbn || !quantity) {
        return res.status(400).json({
            error: 'Title, author, ISBN, and quantity are required.'
        });
    }

    try {
        // Fetch existing book to calculate available delta
        const [rows] = await db.query(
            'SELECT quantity, available FROM books WHERE id = ?', [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: 'Book not found.' });
        }

        const oldBook   = rows[0];
        const issued    = oldBook.quantity - oldBook.available; // copies currently out
        const newAvail  = quantity - issued;                    // recalculate available

        if (newAvail < 0) {
            return res.status(400).json({
                error: `Cannot set quantity below ${issued}. That many copies are currently issued.`
            });
        }

        await db.query(
            `UPDATE books
             SET title = ?, author = ?, isbn = ?,
                 quantity = ?, available = ?
             WHERE id = ?`,
            [title, author, isbn, quantity, newAvail, id]
        );

        res.status(200).json({ message: 'Book updated successfully.' });

    } catch (err) {
        console.error('Update book error:', err.message);
        res.status(500).json({ error: 'Server error updating book.' });
    }
});

// ============================================================
// DELETE /api/books/:id
// Delete a book — Admin only
// ============================================================
router.delete('/:id', verifyToken, isAdmin, async (req, res) => {
    const { id } = req.params;

    try {
        // Prevent deletion if copies are currently issued
        const [rows] = await db.query(
            `SELECT quantity, available FROM books WHERE id = ?`, [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: 'Book not found.' });
        }

        const issued = rows[0].quantity - rows[0].available;

        if (issued > 0) {
            return res.status(400).json({
                error: `Cannot delete. ${issued} copy/copies are currently issued.`
            });
        }

        await db.query('DELETE FROM books WHERE id = ?', [id]);

        res.status(200).json({ message: 'Book deleted successfully.' });

    } catch (err) {
        console.error('Delete book error:', err.message);
        res.status(500).json({ error: 'Server error deleting book.' });
    }
});

module.exports = router;