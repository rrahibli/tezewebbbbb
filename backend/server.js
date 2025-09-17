require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 4242;
const ORIGIN = process.env.ORIGIN || '*';

app.use(cors({ origin: ORIGIN === '*' ? true : ORIGIN, credentials: false }));
app.use(express.json());

// Health
app.get('/', (_req, res) => res.json({ ok: true, name: 'giftora-backend' }));

// Map packages to hosted checkout links
const PAYMENT_LINKS = {
  bronze: process.env.PAYMENT_LINK_BRONZE || '',
  silver: process.env.PAYMENT_LINK_SILVER || '',
  gold: process.env.PAYMENT_LINK_GOLD || ''
};

function detectPackage(ticket) {
  if (!ticket) return null;
  const t = String(ticket).toLowerCase();
  if (t.includes('bronze') || t.includes('bürünc')) return 'bronze';
  if (t.includes('silver') || t.includes('gümüş')) return 'silver';
  if (t.includes('gold')   || t.includes('qızıl'))  return 'gold';
  return null;
}

// POST /buy -> returns hosted payment_url based on package
app.post('/buy', (req, res) => {
  try {
    const { name, email, ticket } = req.body || {};
    if (!name || !email || !ticket) return res.status(400).json({ success:false, message:'Missing fields' });
    const pkg = detectPackage(ticket);
    if (!pkg) return res.status(400).json({ success:false, message:'Unknown package' });
    const url = PAYMENT_LINKS[pkg];
    if (!url) return res.status(503).json({ success:false, message:'Payment link not configured' });
    return res.json({ success:true, payment_url:url });
  } catch (e) {
    console.error('BUY ERR', e);
    return res.status(500).json({ success:false, message:'Server error' });
  }
});

// POST /contact -> log or forward message (demo: log only)
app.post('/contact', (req, res) => {
  try {
    const { name, email, message } = req.body || {};
    if (!name || !email || !message) return res.status(400).json({ success:false, message:'Missing fields' });
    console.log('CONTACT:', { name, email, message });
    // TODO: send email via SMTP/service if needed
    return res.json({ success:true });
  } catch (e) {
    console.error('CONTACT ERR', e);
    return res.status(500).json({ success:false, message:'Server error' });
  }
});

app.listen(PORT, () => console.log(`Giftora backend running on :${PORT}`));
