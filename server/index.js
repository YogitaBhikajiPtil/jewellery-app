const path = require('path');
const express = require('express');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });

const sequelize = require('./config/database');
const { ensurePublicCodeColumnAndBackfill } = require('./utils/migratePublicCode');
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const pageRoutes = require('./routes/pageRoutes');




const app = express();

app.use((req, res, next) => {
  res.on('finish', () => {
    console.log(req.method, req.originalUrl, res.statusCode);
  });
  next();
});


const PORT = process.env.PORT || 5000;

// Let Express read JSON request bodies
app.use(express.json());

// Simple test route to check if the server is alive
app.get('/', (req, res) => {
  res.json({ message: 'Jewellery API is running' });
});

// Staff authentication routes (login only, no public sign-up)
app.use('/api/auth', authRoutes);

// Product API routes
app.use('/api/products', productRoutes);

// Mobile-friendly product web page route
app.use('/p', pageRoutes);

// Connect to MySQL, create tables if needed, then start the server
async function startServer() {
  try {
    await sequelize.authenticate();
    console.log('Connected to MySQL database.');

    await sequelize.sync();
    await ensurePublicCodeColumnAndBackfill();
    console.log('Database tables synced.');

    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
