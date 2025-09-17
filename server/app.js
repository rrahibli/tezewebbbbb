import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import Joi from 'joi';
import { createOrder, captureOrder } from './paypal.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4242;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5500';
const SERVER_PUBLIC_URL = process.env.SERVER_PUBLIC_URL || `http://localhost:${PORT}`;
const PAYPAL_CURRENCY = process.env.PAYPAL_CURRENCY || 'USD';

app.use(helmet());
app.use(express.json());

// CORS with env-based allow list; set ALLOWED_ORIGINS=* to allow all
const ENV_ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map(s=>s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    if (ENV_ALLOWED.includes('*')) return cb(null, true);
    const allow = new Set([
      FRONTEND_URL,
      `http://localhost:${PORT}`,
      `https://localhost:${PORT}`,
      'http://localhost:3000',
      'http://127.0.0.1:5500',
      'http://localhost:5500',
      ...ENV_ALLOWED
    ]);
    return cb(null, allow.has(origin));
  }
}));

app.set('trust proxy', 1);
app.use(rateLimit({ windowMs: 15*60*1000, max: 300 }));

app.get('/health', (req,res)=> res.json({ ok:true }));

// Root: redirect to frontend if set (and not localhost), else show API status
app.get('/', (req, res) => {
  const front = process.env.FRONTEND_URL || '';
  if (front && !front.includes('localhost')) {
    return res.redirect(302, front);
  }
  return res.json({ ok: true, name: 'Giftora API', endpoints: ['/health','/buy','/contact','/paypal/success','/paypal/cancel'] });
});

const buySchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  ticket: Joi.string().valid('bronze','silver','gold').required()
});

const amountMap = { bronze: '2.00', silver: '4.00', gold: '6.00' };
const descMap = { bronze: 'Bronze package', silver: 'Silver package', gold: 'Gold package' };

app.post('/buy', async (req, res) => {
  const { error, value } = buySchema.validate(req.body || {});
  if (error) return res.status(400).json({ message: 'Invalid input', details: error.details });
  const { name, email, ticket } = value;
  try {
    const amount = amountMap[ticket];
    const description = `${descMap[ticket]} • ${name} • ${email}`;
    const order = await createOrder({
      amount,
      currency: PAYPAL_CURRENCY,
      description,
      return_url: `${SERVER_PUBLIC_URL}/paypal/success`,
      cancel_url: `${SERVER_PUBLIC_URL}/paypal/cancel`
    });
    const approveLink = order.links?.find(l=> l.rel === 'approve')?.href;
    if(!approveLink) return res.status(500).json({ message:'Unable to create payment.' });
    return res.json({ success:true, payment_url: approveLink, order_id: order.id });
  } catch (e) {
    console.error('PayPal create order error:', e);
    return res.status(500).json({ message:'Payment initialization failed.' });
  }
});

app.get('/paypal/success', async (req, res) => {
  try {
    const orderId = req.query.token || req.query.orderId || req.query.orderID;
    if(!orderId) return res.status(400).send('Missing order token');
    await captureOrder(orderId);
    const u = new URL(FRONTEND_URL);
    u.searchParams.set('status','success');
    return res.redirect(302, u.toString());
  } catch(e){
    console.error('PayPal capture error:', e);
    const u = new URL(FRONTEND_URL);
    u.searchParams.set('status','error');
    return res.redirect(302, u.toString());
  }
});

app.get('/paypal/cancel', (req, res)=>{
  const u = new URL(FRONTEND_URL);
  u.searchParams.set('status','cancel');
  return res.redirect(302, u.toString());
});

const contactSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  message: Joi.string().min(5).max(2000).required()
});

app.post('/contact', (req, res) => {
  const { error } = contactSchema.validate(req.body || {});
  if (error) return res.status(400).json({ message: 'Invalid input', details: error.details });
  return res.json({ message: 'Mesajınız göndərildi.' });
});

app.listen(PORT, () => console.log(`Giftora server listening on ${PORT}`));