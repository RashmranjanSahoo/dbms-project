// ============================================================
// backend/routes/transactions.js
// Handles Book Issue, Return, and Transaction Log operations
// ============================================================

const express                    = require('express');
const db                         = require('../db');
const { verifyToken, isAdmin }   = require('./auth');

const router = express.Router();

// ============================================================
// GET /api/transactions
// Fetch all transactions with user & book details — Admin only
// ============================================================
router.get('/', verifyToken, isAdmin, async (req, res) => {
    try {
        // Optional filter by status: ?status=issued or ?status=returned
        const { status } = req.query;

        let query = `
            SELECT
                t.id,
                t.issue_date,
                t.return_date,
                t.status,
                t.created_at,
                u.id   AS user_id,
                u.name AS user_name,
                u.email AS user_email,
                b.id   AS book_id,
                b.title AS book_title,
                b.author AS book_author,
                b.isbn AS book_isbn
            FROM transactions t
            JOIN users u ON t.user_id = u.id
            JOIN books b ON t.book_id = b.id
        `;

        const params = [];

        // Append status filter if provided
        if (status === 'issued' || status === 'returned') {
            query += ' WHERE t.status = ?';
            params.push(status);
        }

        query += ' ORDER BY t.created_at DESC';

        const [transactions] = await db.query(query, params);

        res.status(200).json({
            count: transactions.length,
            transactions
        });

    } catch (err) {
        console.error('Fetch transactions error:', err.message);
        res.status(500).json({ error: 'Server error fetching transactions.' });
    }
});

// ============================================================
// GET /api/transactions/my
// Fetch transactions for the currently logged-in user
// ============================================================
router.get('/my', verifyToken, async (req, res) => {
    try {
        const [transactions] = await db.query(
            `SELECT
                t.id,
                t.issue_date,
                t.return_date,
                t.status,
                t.created_at,
                b.id     AS book_id,
                b.title  AS book_title,
                b.author AS book_author,
                b.isbn   AS book_isbn
             FROM transactions t
             JOIN books b ON t.book_id = b.id
             WHERE t.user_id = ?
             ORDER BY t.created_at DESC`,
            [req.user.id]
        );

        res.status(200).json({
            count: transactions.length,
            transactions
        });

    } catch (err) {
        console.error('Fetch my transactions error:', err.message);
        res.status(500).json({ error: 'Server error fetching your transactions.' });
    }
});

// ============================================================
// GET /api/transactions/:id
// Fetch a single transaction by ID — Admin only
// ============================================================
router.get('/:id', verifyToken, isAdmin, async (req, res) => {
    const { id } = req.params;

    try {
        const [rows] = await db.query(
            `SELECT
                t.id,
                t.issue_date,
                t.return_date,
                t.status,
                t.created_at,
                u.id    AS user_id,
                u.name  AS user_name,
                u.email AS user_email,
                b.id    AS book_id,
                b.title AS book_title,
                b.author AS book_author,
                b.isbn  AS book_isbn
             FROM transactions t
             JOIN users u ON t.user_id = u.id
             JOIN books b ON t.book_id = b.id
             WHERE t.id = ?`,
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: 'Transaction not found.' });
        }

        res.status(200).json({ transaction: rows[0] });

    } catch (err) {
        console.error('Fetch transaction error:', err.message);
        res.status(500).json({ error: 'Server error fetching transaction.' });
    }
});

// ============================================================
// POST /api/transactions/issue
// Issue a book to a user — Admin only
// ============================================================
router.post('/issue', verifyToken, isAdmin, async (req, res) => {
    const { user_id, book_id, issue_date } = req.body;

    // Validate required fields
    if (!user_id || !book_id || !issue_date) {
        return res.status(400).json({
            error: 'user_id, book_id, and issue_date are required.'
        });
    }

    try {
        // 1. Check the user exists
        const [userRows] = await db.query(
            'SELECT id FROM users WHERE id = ?', [user_id]
        );
        if (userRows.length === 0) {
            return res.status(404).json({ error: 'User not found.' });
        }

        // 2. Check the book exists and has available copies
        const [bookRows] = await db.query(
            'SELECT id, title, available FROM books WHERE id = ?', [book_id]
        );
        if (bookRows.length === 0) {
            return res.status(404).json({ error: 'Book not found.' });
        }

        const book = bookRows[0];
        if (book.available < 1) {
            return res.status(400).json({
                error: `"${book.title}" is currently out of stock.`
            });
        }

        // 3. Check if this user already has this book issued
        const [activeIssue] = await db.query(
            `SELECT id FROM transactions
             WHERE user_id = ? AND book_id = ? AND status = 'issued'`,
            [user_id, book_id]
        );
        if (activeIssue.length > 0) {
            return res.status(400).json({
                error: 'This user already has this book issued.'
            });
        }

        // 4. Create the transaction record
        const [result] = await db.query(
            `INSERT INTO transactions (user_id, book_id, issue_date, status)
             VALUES (?, ?, ?, 'issued')`,
            [user_id, book_id, issue_date]
        );

        // 5. Decrement available count on the book
        await db.query(
            'UPDATE books SET available = available - 1 WHERE id = ?',
            [book_id]
        );

        res.status(201).json({
            message: `Book issued successfully.`,
            transactionId: result.insertId
        });

    } catch (err) {
        console.error('Issue book error:', err.message);
        res.status(500).json({ error: 'Server error issuing book.' });
    }
});

// ============================================================
// PUT /api/transactions/return/:id
// Return a book — Admin only
// ============================================================
router.put('/return/:id', verifyToken, isAdmin, async (req, res) => {
    const { id }          = req.params;
    const { return_date } = req.body;

    if (!return_date) {
        return res.status(400).json({ error: 'return_date is required.' });
    }

    try {
        // 1. Fetch the transaction
        const [rows] = await db.query(
            `SELECT * FROM transactions WHERE id = ?`, [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: 'Transaction not found.' });
        }

        const transaction = rows[0];

        // 2. Check it hasn't already been returned
        if (transaction.status === 'returned') {
            return res.status(400).json({
                error: 'This book has already been returned.'
            });
        }

        // 3. Validate return_date is not before issue_date
        if (new Date(return_date) < new Date(transaction.issue_date)) {
            return res.status(400).json({
                error: 'Return date cannot be before issue date.'
            });
        }

        // 4. Mark transaction as returned
        await db.query(
            `UPDATE transactions
             SET return_date = ?, status = 'returned'
             WHERE id = ?`,
            [return_date, id]
        );

        // 5. Increment available count on the book
        await db.query(
            'UPDATE books SET available = available + 1 WHERE id = ?',
            [transaction.book_id]
        );

        res.status(200).json({ message: 'Book returned successfully.' });

    } catch (err) {
        console.error('Return book error:', err.message);
        res.status(500).json({ error: 'Server error returning book.' });
    }
});

// ============================================================
// DELETE /api/transactions/:id
// Delete a transaction record — Admin only
// ============================================================
router.delete('/:id', verifyToken, isAdmin, async (req, res) => {
    const { id } = req.params;

    try {
        // Only allow deletion of returned transactions
        const [rows] = await db.query(
            'SELECT * FROM transactions WHERE id = ?', [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: 'Transaction not found.' });
        }

        if (rows[0].status === 'issued') {
            return res.status(400).json({
                error: 'Cannot delete an active transaction. Return the book first.'
            });
        }

        await db.query('DELETE FROM transactions WHERE id = ?', [id]);

        res.status(200).json({ message: 'Transaction deleted successfully.' });

    } catch (err) {
        console.error('Delete transaction error:', err.message);
        res.status(500).json({ error: 'Server error deleting transaction.' });
    }
});

module.exports = router;