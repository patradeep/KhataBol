import { Router } from 'express';
import multer from 'multer';
import {
  createCustomer,
  createProduct,
  getDashboard,
  getHealth,
  updateCustomerPhone,
  updateProduct,
} from '../controllers/ledgerController.js';
import {
  handleVoiceCommand,
  undoLast,
  warmupVoice,
} from '../controllers/voiceController.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

router.get('/health', getHealth);
router.get('/dashboard', getDashboard);

router.post('/products', createProduct);
router.patch('/products/:id', updateProduct);

router.post('/customers', createCustomer);
router.patch('/customers/:id/phone', updateCustomerPhone);

router.get('/voice-command/warmup', warmupVoice);
router.post('/voice-command', upload.single('audio'), handleVoiceCommand);
router.post('/undo-last', undoLast);

export default router;
