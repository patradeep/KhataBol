import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDatabase } from './config/db.js';
import apiRoutes from './routes/apiRoutes.js';

const PORT = Number(process.env.PORT || 5001);
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/khatabol';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();

app.use(
  cors({
    origin: CLIENT_ORIGIN.split(',').map((s) => s.trim()),
  })
);
app.use(express.json({ limit: '10mb' }));
app.use('/api', apiRoutes);

connectDatabase(MONGODB_URI)
  .then(() => {
    app.listen(PORT, () => {
      console.log(`KhataBol backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start backend:', err);
    process.exit(1); 
  });
