-- ============================================================
-- Library Management System - Database Schema
-- ============================================================
-- Run this file in your MySQL client to set up the database.
-- Command: mysql -u root -p < database/schema.sql
-- ============================================================

-- Create and select the database
CREATE DATABASE IF NOT EXISTS library_db;
USE library_db;

-- ============================================================
-- TABLE: users
-- Stores admin and student accounts
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100)        NOT NULL,
    email       VARCHAR(150)        NOT NULL UNIQUE,
    password    VARCHAR(255)        NOT NULL,          -- bcrypt hashed
    role        ENUM('admin','student') DEFAULT 'student',
    created_at  TIMESTAMP           DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE: books
-- Stores the library book catalog
-- ============================================================
CREATE TABLE IF NOT EXISTS books (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    title       VARCHAR(200)        NOT NULL,
    author      VARCHAR(150)        NOT NULL,
    isbn        VARCHAR(20)         NOT NULL UNIQUE,
    quantity    INT                 NOT NULL DEFAULT 1,  -- total copies
    available   INT                 NOT NULL DEFAULT 1,  -- copies currently available
    created_at  TIMESTAMP           DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLE: transactions
-- Tracks book issue and return events
-- ============================================================
CREATE TABLE IF NOT EXISTS transactions (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT                 NOT NULL,
    book_id     INT                 NOT NULL,
    issue_date  DATE                NOT NULL,
    return_date DATE                DEFAULT NULL,       -- NULL until returned
    status      ENUM('issued','returned') DEFAULT 'issued',
    created_at  TIMESTAMP           DEFAULT CURRENT_TIMESTAMP,

    -- Foreign key relationships
    CONSTRAINT fk_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_book
        FOREIGN KEY (book_id) REFERENCES books(id)
        ON DELETE CASCADE
);

-- ============================================================
-- SEED DATA: Default admin account
-- Password: admin123  (bcrypt hash generated separately in app)
-- ============================================================
INSERT INTO users (name, email, password, role) VALUES (
    'Admin',
    'admin@library.com',
    '$2b$10$wQc5Q1z1Xv3Yk7Lm9Np4OeVRtGHs2dJfKaB8uCxMiYlZo6pEq3rS',
    'admin'
);

-- ============================================================
-- SEED DATA: Sample books
-- ============================================================
INSERT INTO books (title, author, isbn, quantity, available) VALUES
    ('The Great Gatsby',        'F. Scott Fitzgerald', '978-0743273565', 3, 3),
    ('To Kill a Mockingbird',   'Harper Lee',          '978-0061935466', 2, 2),
    ('1984',                    'George Orwell',        '978-0451524935', 4, 4),
    ('Clean Code',              'Robert C. Martin',    '978-0132350884', 2, 2),
    ('Introduction to Algorithms', 'Cormen et al.',   '978-0262033848', 1, 1);