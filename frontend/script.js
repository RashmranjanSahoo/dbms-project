// ============================================================
// frontend/script.js
// All frontend logic: auth, books, users, transactions
// ============================================================

const API = 'http://localhost:3000/api';

// ============================================================
// UTILITY HELPERS
// ============================================================

// Get JWT token from localStorage
function getToken() {
    return localStorage.getItem('lms_token');
}

// Get logged-in user object from localStorage
function getUser() {
    const u = localStorage.getItem('lms_user');
    return u ? JSON.parse(u) : null;
}

// Check if current user is admin
function isAdmin() {
    const user = getUser();
    return user && user.role === 'admin';
}

// Make authenticated API requests
async function apiFetch(endpoint, method = 'GET', body = null) {
    const options = {
        method,
        headers: {
            'Content-Type':  'application/json',
            'Authorization': `Bearer ${getToken()}`
        }
    };
    if (body) options.body = JSON.stringify(body);

    const res  = await fetch(`${API}${endpoint}`, options);
    const data = await res.json();
    return { ok: res.ok, status: res.status, data };
}

// Show a message inside a message box element
function showMsg(id, text, type = 'error') {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent   = text;
    el.className     = `msg-box ${type}`;
    el.style.display = 'block';
    // Auto-hide success messages after 3 seconds
    if (type === 'success') setTimeout(() => el.classList.add('hidden'), 3000);
}

// Format a date string to DD/MM/YYYY
function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric'
    });
}

// Today's date in YYYY-MM-DD for date inputs
function todayISO() {
    return new Date().toISOString().split('T')[0];
}

// ============================================================
// AUTH — LOGIN PAGE (index.html)
// ============================================================

// Switch between Login and Register tabs
function switchTab(tab) {
    const loginForm    = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const loginTab     = document.getElementById('loginTab');
    const registerTab  = document.getElementById('registerTab');
    if (!loginForm) return; // not on auth page

    if (tab === 'login') {
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
        loginTab.classList.add('active');
        registerTab.classList.remove('active');
    } else {
        registerForm.classList.remove('hidden');
        loginForm.classList.add('hidden');
        registerTab.classList.add('active');
        loginTab.classList.remove('active');
    }
}

// Toggle password visibility
function togglePassword(inputId, icon) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === 'password') {
        input.type   = 'text';
        icon.classList.replace('fa-eye', 'fa-eye-slash');
    } else {
        input.type   = 'password';
        icon.classList.replace('fa-eye-slash', 'fa-eye');
    }
}

// Handle Login form submission
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email    = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;
        const btn      = document.getElementById('loginBtn');

        btn.disabled   = true;
        btn.innerHTML  = '<i class="fa fa-spinner fa-spin"></i> Logging in...';

        try {
            const res = await fetch(`${API}/auth/login`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ email, password })
            });
            const data = await res.json();

            if (res.ok) {
                // Save token and user info to localStorage
                localStorage.setItem('lms_token', data.token);
                localStorage.setItem('lms_user',  JSON.stringify(data.user));
                showMsg('loginMsg', 'Login successful! Redirecting...', 'success');
                setTimeout(() => window.location.href = 'dashboard.html', 800);
            } else {
                showMsg('loginMsg', data.error || 'Login failed.', 'error');
                btn.disabled  = false;
                btn.innerHTML = '<i class="fa fa-sign-in-alt"></i> Login';
            }
        } catch (err) {
            showMsg('loginMsg', 'Cannot connect to server.', 'error');
            btn.disabled  = false;
            btn.innerHTML = '<i class="fa fa-sign-in-alt"></i> Login';
        }
    });
}

// Handle Register form submission
const registerForm = document.getElementById('registerForm');
if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name     = document.getElementById('regName').value.trim();
        const email    = document.getElementById('regEmail').value.trim();
        const password = document.getElementById('regPassword').value;
        const role     = document.getElementById('regRole').value;
        const btn      = document.getElementById('registerBtn');

        if (password.length < 6) {
            return showMsg('registerMsg', 'Password must be at least 6 characters.', 'error');
        }

        btn.disabled  = true;
        btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Registering...';

        try {
            const res = await fetch(`${API}/auth/register`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ name, email, password, role })
            });
            const data = await res.json();

            if (res.ok) {
                showMsg('registerMsg', 'Registered successfully! You can now login.', 'success');
                registerForm.reset();
                setTimeout(() => switchTab('login'), 1500);
            } else {
                showMsg('registerMsg', data.error || 'Registration failed.', 'error');
            }
        } catch (err) {
            showMsg('registerMsg', 'Cannot connect to server.', 'error');
        }

        btn.disabled  = false;
        btn.innerHTML = '<i class="fa fa-user-plus"></i> Register';
    });
}

// ============================================================
// DASHBOARD PAGE (dashboard.html)
// ============================================================

// Run on dashboard page load
window.addEventListener('DOMContentLoaded', () => {
    // Redirect to login if not authenticated
    if (window.location.pathname.includes('dashboard')) {
        if (!getToken()) {
            window.location.href = 'index.html';
            return;
        }
        initDashboard();
    }

    // Redirect to dashboard if already logged in on login page
    if (window.location.pathname.includes('index') || window.location.pathname === '/') {
        if (getToken()) window.location.href = 'dashboard.html';
    }
});

// Initialize the dashboard
function initDashboard() {
    const user = getUser();

    // Set sidebar user info
    document.getElementById('sidebarUserName').textContent = user?.name  || 'User';
    document.getElementById('sidebarUserRole').textContent = user?.role  || '—';

    // Set topbar date
    document.getElementById('topbarDate').textContent =
        new Date().toLocaleDateString('en-IN', {
            weekday: 'long', year: 'numeric',
            month: 'long',   day: 'numeric'
        });

    // Hide admin-only elements for students
    if (!isAdmin()) {
        document.querySelectorAll('.admin-only')
                .forEach(el => el.style.display = 'none');
    }

    // Load initial data
    loadDashboardStats();
    loadRecentTransactions();
}

// Logout
function logout() {
    localStorage.removeItem('lms_token');
    localStorage.removeItem('lms_user');
    window.location.href = 'index.html';
}

// ============================================================
// SECTION NAVIGATION
// ============================================================
function showSection(name) {
    // Hide all sections
    document.querySelectorAll('.section')
            .forEach(s => s.classList.remove('active'));

    // Remove active from all nav links
    document.querySelectorAll('.nav-link')
            .forEach(l => l.classList.remove('active'));

    // Show target section
    const sec = document.getElementById(`sec-${name}`);
    if (sec) sec.classList.add('active');

    // Set nav link active
    const links = document.querySelectorAll('.nav-link');
    links.forEach(l => {
        if (l.getAttribute('onclick')?.includes(name)) {
            l.classList.add('active');
        }
    });

    // Update page title
    const titles = {
        dashboard:    'Dashboard',
        books:        'Books Management',
        users:        'Users',
        issue:        'Issue a Book',
        transactions: 'Transaction Logs'
    };
    document.getElementById('pageTitle').textContent = titles[name] || 'Dashboard';

    // Load section-specific data
    if (name === 'books')        loadBooks();
    if (name === 'users')        loadUsers();
    if (name === 'transactions') loadTransactions();
    if (name === 'issue')        loadIssueForm();

    // Close sidebar on mobile
    document.getElementById('sidebar').classList.remove('open');
}

// Toggle mobile sidebar
function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// ============================================================
// DASHBOARD STATS
// ============================================================
async function loadDashboardStats() {
    try {
        // Fetch books for stats
        const { ok: bOk, data: bData } = await apiFetch('/books');
        if (bOk) {
            const books     = bData.books;
            const totalQty  = books.reduce((sum, b) => sum + b.quantity,  0);
            const totalAvail= books.reduce((sum, b) => sum + b.available, 0);
            const issued    = totalQty - totalAvail;

            document.getElementById('statTotalBooks').textContent = books.length;
            document.getElementById('statAvailable').textContent  = totalAvail;
            document.getElementById('statIssued').textContent     = issued;
        }

        // Fetch user count (admin only)
        if (isAdmin()) {
            const { ok: uOk, data: uData } = await apiFetch('/auth/users');
            if (uOk) {
                document.getElementById('statUsers').textContent = uData.users.length;
            }
        } else {
            document.getElementById('statUsers').textContent = '—';
        }

    } catch (err) {
        console.error('Stats error:', err);
    }
}

// ============================================================
// RECENT TRANSACTIONS (dashboard)
// ============================================================
async function loadRecentTransactions() {
    const tbody = document.getElementById('recentTxBody');
    try {
        const endpoint = isAdmin() ? '/transactions?limit=5' : '/transactions/my';
        const { ok, data } = await apiFetch(endpoint);

        if (!ok) { tbody.innerHTML = `<tr><td colspan="6" class="loading">Failed to load.</td></tr>`; return; }

        const txs = (data.transactions || []).slice(0, 5);
        if (txs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="loading">No transactions yet.</td></tr>`;
            return;
        }

        tbody.innerHTML = txs.map((t, i) => `
            <tr>
                <td>${i + 1}</td>
                <td>${t.user_name  || '—'}</td>
                <td>${t.book_title || '—'}</td>
                <td>${formatDate(t.issue_date)}</td>
                <td>${formatDate(t.return_date)}</td>
                <td><span class="badge badge-${t.status}">${t.status}</span></td>
            </tr>
        `).join('');

    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="loading">Error loading data.</td></tr>`;
    }
}

// ============================================================
// BOOKS
// ============================================================
let allBooks = []; // cache for search filtering

async function loadBooks() {
    const tbody = document.getElementById('booksTableBody');
    tbody.innerHTML = `<tr><td colspan="7" class="loading">Loading...</td></tr>`;

    const { ok, data } = await apiFetch('/books');
    if (!ok) {
        tbody.innerHTML = `<tr><td colspan="7" class="loading">Failed to load books.</td></tr>`;
        return;
    }

    allBooks = data.books || [];
    renderBooks(allBooks);
}

function renderBooks(books) {
    const tbody = document.getElementById('booksTableBody');

    if (books.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="loading">No books found.</td></tr>`;
        return;
    }

    tbody.innerHTML = books.map((b, i) => `
        <tr>
            <td>${i + 1}</td>
            <td><strong>${b.title}</strong></td>
            <td>${b.author}</td>
            <td><code>${b.isbn}</code></td>
            <td>${b.quantity}</td>
            <td>
                <span class="badge ${b.available > 0 ? 'badge-returned' : 'badge-issued'}">
                    ${b.available}
                </span>
            </td>
            ${isAdmin() ? `
            <td>
                <div class="action-btns">
                    <button class="btn-icon btn-edit"
                            onclick="openBookModal(${JSON.stringify(b).replace(/"/g, '&quot;')})">
                        <i class="fa fa-pen"></i> Edit
                    </button>
                    <button class="btn-icon btn-delete"
                            onclick="deleteBook(${b.id}, '${b.title.replace(/'/g, "\\'")}')">
                        <i class="fa fa-trash"></i> Delete
                    </button>
                </div>
            </td>` : '<td>—</td>'}
        </tr>
    `).join('');
}

// Client-side search filter
function searchBooks() {
    const q = document.getElementById('bookSearch').value.toLowerCase();
    const filtered = allBooks.filter(b =>
        b.title.toLowerCase().includes(q)  ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q)
    );
    renderBooks(filtered);
}

// Open Add or Edit modal
function openBookModal(book = null) {
    document.getElementById('modalBookId').value     = book ? book.id    : '';
    document.getElementById('modalBookTitle').value  = book ? book.title : '';
    document.getElementById('modalBookAuthor').value = book ? book.author: '';
    document.getElementById('modalBookIsbn').value   = book ? book.isbn  : '';
    document.getElementById('modalBookQty').value    = book ? book.quantity: '';
    document.getElementById('modalTitle').textContent= book ? 'Edit Book' : 'Add New Book';
    document.getElementById('modalMsg').className    = 'msg-box hidden';
    document.getElementById('bookModal').classList.remove('hidden');
}

function closeBookModal() {
    document.getElementById('bookModal').classList.add('hidden');
}

// Save book (Add or Update)
async function saveBook() {
    const id     = document.getElementById('modalBookId').value;
    const title  = document.getElementById('modalBookTitle').value.trim();
    const author = document.getElementById('modalBookAuthor').value.trim();
    const isbn   = document.getElementById('modalBookIsbn').value.trim();
    const qty    = parseInt(document.getElementById('modalBookQty').value);

    if (!title || !author || !isbn || !qty) {
        return showMsg('modalMsg', 'All fields are required.', 'error');
    }

    const method   = id ? 'PUT' : 'POST';
    const endpoint = id ? `/books/${id}` : '/books';
    const { ok, data } = await apiFetch(endpoint, method,
        { title, author, isbn, quantity: qty }
    );

    if (ok) {
        showMsg('modalMsg', data.message, 'success');
        setTimeout(() => { closeBookModal(); loadBooks(); loadDashboardStats(); }, 800);
    } else {
        showMsg('modalMsg', data.error || 'Failed to save book.', 'error');
    }
}

// Delete a book
async function deleteBook(id, title) {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;

    const { ok, data } = await apiFetch(`/books/${id}`, 'DELETE');
    if (ok) {
        loadBooks();
        loadDashboardStats();
    } else {
        alert(data.error || 'Failed to delete book.');
    }
}

// ============================================================
// USERS (Admin only)
// ============================================================
async function loadUsers() {
    const tbody = document.getElementById('usersTableBody');
    tbody.innerHTML = `<tr><td colspan="5" class="loading">Loading...</td></tr>`;

    const { ok, data } = await apiFetch('/auth/users');
    if (!ok) {
        tbody.innerHTML = `<tr><td colspan="5" class="loading">Failed to load users.</td></tr>`;
        return;
    }

    const users = data.users || [];
    if (users.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="loading">No users found.</td></tr>`;
        return;
    }

    tbody.innerHTML = users.map((u, i) => `
        <tr>
            <td>${i + 1}</td>
            <td>${u.name}</td>
            <td>${u.email}</td>
            <td><span class="badge badge-${u.role}">${u.role}</span></td>
            <td>${formatDate(u.created_at)}</td>
        </tr>
    `).join('');
}

// ============================================================
// ISSUE BOOK FORM
// ============================================================
async function loadIssueForm() {
    // Set today's date as default
    document.getElementById('issueDate').value = todayISO();

    // Populate user dropdown
    const userSel = document.getElementById('issueUserId');
    const { ok: uOk, data: uData } = await apiFetch('/auth/users');
    if (uOk) {
        userSel.innerHTML = '<option value="">— Select a user —</option>' +
            (uData.users || []).map(u =>
                `<option value="${u.id}">${u.name} (${u.email})</option>`
            ).join('');
    }

    // Populate book dropdown (only available books)
    const bookSel = document.getElementById('issueBookId');
    const { ok: bOk, data: bData } = await apiFetch('/books');
    if (bOk) {
        const available = (bData.books || []).filter(b => b.available > 0);
        bookSel.innerHTML = '<option value="">— Select a book —</option>' +
            available.map(b =>
                `<option value="${b.id}">${b.title} (${b.available} left)</option>`
            ).join('');
    }
}

async function issueBook() {
    const user_id    = document.getElementById('issueUserId').value;
    const book_id    = document.getElementById('issueBookId').value;
    const issue_date = document.getElementById('issueDate').value;

    if (!user_id || !book_id || !issue_date) {
        return showMsg('issueMsg', 'Please fill all fields.', 'error');
    }

    const { ok, data } = await apiFetch('/transactions/issue', 'POST',
        { user_id, book_id, issue_date }
    );

    if (ok) {
        showMsg('issueMsg', data.message, 'success');
        loadIssueForm();       // reset dropdowns
        loadDashboardStats();  // update available count
    } else {
        showMsg('issueMsg', data.error || 'Failed to issue book.', 'error');
    }
}

// ============================================================
// TRANSACTIONS
// ============================================================
let allTransactions = [];

async function loadTransactions() {
    const tbody = document.getElementById('txTableBody');
    tbody.innerHTML = `<tr><td colspan="7" class="loading">Loading...</td></tr>`;

    const endpoint = isAdmin() ? '/transactions' : '/transactions/my';
    const { ok, data } = await apiFetch(endpoint);

    if (!ok) {
        tbody.innerHTML = `<tr><td colspan="7" class="loading">Failed to load.</td></tr>`;
        return;
    }

    allTransactions = data.transactions || [];
    renderTransactions(allTransactions);
}

function renderTransactions(txs) {
    const tbody = document.getElementById('txTableBody');

    if (txs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="loading">No transactions found.</td></tr>`;
        return;
    }

    tbody.innerHTML = txs.map((t, i) => `
        <tr>
            <td>${i + 1}</td>
            <td>${t.user_name  || getUser()?.name || '—'}</td>
            <td>${t.book_title || '—'}</td>
            <td>${formatDate(t.issue_date)}</td>
            <td>${formatDate(t.return_date)}</td>
            <td><span class="badge badge-${t.status}">${t.status}</span></td>
            ${isAdmin() ? `
            <td>
                <div class="action-btns">
                    ${t.status === 'issued' ? `
                    <button class="btn-icon btn-return"
                            onclick="openReturnModal(${t.id})">
                        <i class="fa fa-rotate-left"></i> Return
                    </button>` : `
                    <button class="btn-icon btn-delete"
                            onclick="deleteTransaction(${t.id})">
                        <i class="fa fa-trash"></i> Delete
                    </button>`}
                </div>
            </td>` : '<td>—</td>'}
        </tr>
    `).join('');
}

// Filter by status
function filterTransactions(status, btn) {
    document.querySelectorAll('.filter-btn')
            .forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const filtered = status === 'all'
        ? allTransactions
        : allTransactions.filter(t => t.status === status);
    renderTransactions(filtered);
}

// Return book modal
function openReturnModal(txId) {
    document.getElementById('returnTxId').textContent = `#${txId}`;
    document.getElementById('returnDate').value       = todayISO();
    document.getElementById('returnMsg').className    = 'msg-box hidden';
    document.getElementById('returnModal').dataset.txId = txId;
    document.getElementById('returnModal').classList.remove('hidden');
}

function closeReturnModal() {
    document.getElementById('returnModal').classList.add('hidden');
}

async function confirmReturn() {
    const txId       = document.getElementById('returnModal').dataset.txId;
    const returnDate = document.getElementById('returnDate').value;

    if (!returnDate) {
        return showMsg('returnMsg', 'Please select a return date.', 'error');
    }

    const { ok, data } = await apiFetch(
        `/transactions/return/${txId}`, 'PUT', { return_date: returnDate }
    );

    if (ok) {
        showMsg('returnMsg', data.message, 'success');
        setTimeout(() => {
            closeReturnModal();
            loadTransactions();
            loadDashboardStats();
        }, 800);
    } else {
        showMsg('returnMsg', data.error || 'Failed to return book.', 'error');
    }
}

async function deleteTransaction(id) {
    if (!confirm('Delete this transaction record permanently?')) return;

    const { ok, data } = await apiFetch(`/transactions/${id}`, 'DELETE');
    if (ok) {
        loadTransactions();
    } else {
        alert(data.error || 'Failed to delete transaction.');
    }
}