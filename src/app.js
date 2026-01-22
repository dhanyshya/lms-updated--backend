const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

app.use(cors());
app.use(express.json());

// Routes
const authRoutes = require('./routes/auth.routes');
const userRoutes = require('./routes/user.routes');

app.use('/auth', authRoutes);
app.use('/users', userRoutes);
const subscriptionRoutes = require('./routes/subscription.routes');
const academicProfileRoutes = require('./routes/academicProfile.routes');
const courseRoutes = require('./routes/course.routes');

app.use('/subscriptions', subscriptionRoutes);
app.use('/academic-profile', academicProfileRoutes);
app.use('/courses', courseRoutes);

// Serve static files
const path = require('path');
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

app.get('/', (req, res) => {
    res.send('LMS Backend is running');
});

module.exports = app;
// Trigger restart for Token refactor update
