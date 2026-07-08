const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'no-reply@example.com',
    pass: process.env.EMAIL_PASSWORD || ''
  }
});

module.exports = transporter;
