const app = require('./src/app');
require('dotenv').config();

const port = process.env.PORT || 5000;

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});

// Force restart for Prisma Client update
