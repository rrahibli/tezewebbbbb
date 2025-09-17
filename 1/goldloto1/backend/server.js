const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const app = express();

app.use(cors());
app.use(express.json());

// Random 8 codes generator
function generateCodes() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let codes = [];
  for(let i=0;i<8;i++){
    let c='';
    for(let j=0;j<8;j++) c+=chars[Math.floor(Math.random()*chars.length)];
    codes.push(c);
  }
  return codes;
}

// Email sender (Gmail example)
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'goldloto@gmail.com',       // change this
    pass: '343536'           // change this
  }
});

// Endpoint to "buy" ticket
app.post('/buy', async (req,res)=>{
  const {email} = req.body;
  const codes = generateCodes();

  // Send email
  try {
    await transporter.sendMail({
      from: 'GOLD LOTO <YOUR_EMAIL@gmail.com>',
      to: email,
      subject: 'Your GOLD LOTO Tickets',
      html: `<h2>Your 8 ticket codes:</h2><ul>${codes.map(c=>`<li>${c}</li>`).join('')}</ul>`
    });
  } catch(e){ console.log(e); }

  res.json({success:true, codes});
  console.log('Bought by', email, 'Codes:', codes);
});

app.listen(4242, ()=>console.log('Backend running on http://localhost:4242'));
