const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

// Routes
const authRoutes = require('./routes/auth.routes');

app.use('/auth', authRoutes);

app.get('/', (req, res) => {
    res.send('LMS Backend is running');
});

app.get('/ping', (req, res) => {
    res.json({ pong: true, version: '1.1' });
});

module.exports = app;
