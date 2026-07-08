const nodemailer = require('nodemailer');

// Transporter will be initialized async
let transporter = null;
let emailReady = false;

// Initialize email transporter
async function initializeTransporter() {
  try {
    // Use Gmail if credentials are provided
    if (process.env.GMAIL_USER && process.env.GMAIL_PASSWORD && 
        process.env.GMAIL_USER !== 'your_email@gmail.com') {
      transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_PASSWORD
        },
        debug: true
      });
      console.log(`📧 Email service configured with Gmail (${process.env.GMAIL_USER})`);
      console.log(`   Password length: ${process.env.GMAIL_PASSWORD.length} chars`);
    } 
    // Use Ethereal credentials from .env if provided
    else if (process.env.ETHEREAL_USER && process.env.ETHEREAL_PASS) {
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: process.env.ETHEREAL_USER,
          pass: process.env.ETHEREAL_PASS
        }
      });
      console.log('📧 Email service configured with Ethereal (test mode)');
      console.log(`   View emails at: https://ethereal.email/login`);
      console.log(`   Login with: ${process.env.ETHEREAL_USER}`);
    }
    // Auto-create Ethereal account as fallback
    else {
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
      console.log('📧 Email service configured with Ethereal (auto-generated)');
      console.log(`   Ethereal inbox: https://ethereal.email/login`);
      console.log(`   User: ${testAccount.user}`);
      console.log(`   Pass: ${testAccount.pass}`);
    }
    
    // Verify connection
    await transporter.verify();
    emailReady = true;
    console.log('✅ Email transporter is ready to send');
  } catch (error) {
    console.error('❌ Email service initialization failed:', error.message);
    emailReady = false;
  }
}

// Initialize on module load (skip during tests to avoid network handles)
if (process.env.NODE_ENV !== 'test') {
  initializeTransporter();
}

/**
 * Send order confirmation email
 */
async function sendOrderConfirmation(email, orderNumber, totalAmount, items, discountAmount = 0, couponCode = null) {
  const itemsHtml = items
    .map(
      (item) => `
    <tr style="border-bottom: 1px solid #e5e7eb;">
      <td style="padding: 12px; text-align: left;">${item.product_name || item.name}</td>
      <td style="padding: 12px; text-align: center;">${item.quantity}</td>
      <td style="padding: 12px; text-align: right;">$${Number(item.price).toFixed(2)}</td>
      <td style="padding: 12px; text-align: right;">$${(Number(item.price) * item.quantity).toFixed(2)}</td>
    </tr>
  `
    )
    .join('');

  // Calculate subtotal from items
  const subtotal = items.reduce((sum, item) => sum + (Number(item.price) * item.quantity), 0);
  const tax = (subtotal - discountAmount) * 0.08;
  const shipping = (subtotal - discountAmount) > 50 ? 0 : 9.99;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="margin: 0; font-size: 28px;">Order Confirmed! ✓</h1>
        <p style="margin: 8px 0 0 0; font-size: 16px;">Thank you for your purchase</p>
      </div>

      <div style="background: white; padding: 40px; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
        <h2 style="color: #1f2937; margin-top: 0;">Order Details</h2>
        
        <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; color: #666;">
            <strong>Order Number:</strong> <span style="font-size: 18px; color: #2563eb;">${orderNumber}</span>
          </p>
          <p style="margin: 0; color: #666;">
            <strong>Order Date:</strong> ${new Date().toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin: 30px 0;">
          <thead>
            <tr style="background: #f3f4f6; border-bottom: 2px solid #d1d5db;">
              <th style="padding: 12px; text-align: left; color: #374151;">Product</th>
              <th style="padding: 12px; text-align: center; color: #374151;">Qty</th>
              <th style="padding: 12px; text-align: right; color: #374151;">Price</th>
              <th style="padding: 12px; text-align: right; color: #374151;">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div style="text-align: right; margin: 30px 0; background: #f9fafb; padding: 20px; border-radius: 8px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 10px; padding-bottom: 10px; border-bottom: 1px solid #e5e7eb;">
            <span style="color: #666;">Subtotal:</span>
            <span style="font-weight: bold; color: #1f2937;">$${subtotal.toFixed(2)}</span>
          </div>
          ${discountAmount > 0 ? `
          <div style="display: flex; justify-content: space-between; margin-bottom: 10px; padding-bottom: 10px; border-bottom: 1px solid #e5e7eb; color: #10b981;">
            <span><strong>Discount${couponCode ? ` (${couponCode})` : ''}:</strong></span>
            <span style="font-weight: bold;">-$${discountAmount.toFixed(2)}</span>
          </div>
          ` : ''}
          <div style="display: flex; justify-content: space-between; margin-bottom: 10px; padding-bottom: 10px; border-bottom: 1px solid #e5e7eb;">
            <span style="color: #666;">Tax (8%):</span>
            <span style="font-weight: bold; color: #1f2937;">$${tax.toFixed(2)}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 1px solid #e5e7eb;">
            <span style="color: #666;">Shipping:</span>
            <span style="font-weight: bold; color: #1f2937;">${shipping === 0 ? 'FREE' : '$' + shipping.toFixed(2)}</span>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <strong style="font-size: 18px; color: #1f2937;">Total:</strong>
            <strong style="font-size: 24px; color: #2563eb;">$${Number(totalAmount).toFixed(2)}</strong>
          </div>
        </div>

        <div style="background: #ecfdf5; border-left: 4px solid #10b981; padding: 16px; border-radius: 4px; margin: 30px 0;">
          <p style="margin: 0; color: #065f46;">
            <strong>✓ Payment Status:</strong> Confirmed and Processing
          </p>
          <p style="margin: 8px 0 0 0; color: #047857; font-size: 14px;">
            You'll receive a shipping notification once your order is on the way.
          </p>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">

        <div style="color: #6b7280; font-size: 13px; line-height: 1.6;">
          <p style="margin: 0 0 12px 0;">
            If you have any questions about your order, please visit our website or contact our customer support team.
          </p>
          <p style="margin: 0;">
            <strong>Best regards,</strong><br>
            E-Shop Team
          </p>
        </div>
      </div>

      <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
        <p style="margin: 0;">This is an automated email. Please do not reply to this message.</p>
      </div>
    </div>
  `;

  try {
    if (!emailReady || !transporter) {
      console.error('❌ Email transporter not ready, skipping email');
      return false;
    }
    const info = await transporter.sendMail({
      from: process.env.GMAIL_USER || 'E-Shop <noreply@eshop.com>',
      to: email,
      subject: `Order Confirmed: ${orderNumber}`,
      html
    });
    console.log(`✅ Order confirmation email sent to ${email}`);
    // If using Ethereal, log the preview URL
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`📧 Preview email: ${previewUrl}`);
    }
    return true;
  } catch (error) {
    console.error('❌ Failed to send order email:', error.message);
    return false;
  }
}

/**
 * Send order status update email
 */
async function sendOrderStatusUpdate(email, orderNumber, status, trackingNumber = null) {
  console.log(`\n📧 Attempting to send status update email...`);
  console.log(`   Email: ${email}`);
  console.log(`   Order: ${orderNumber}`);
  console.log(`   Status: ${status}`);
  if (trackingNumber) console.log(`   Tracking: ${trackingNumber}`);
  
  const statusMessages = {
    pending: '⏳ Your order is pending',
    processing: '🔄 Your order is being prepared',
    shipped: '📦 Your order has been shipped!',
    delivered: '✓ Your order has been delivered',
    completed: '✅ Your order has been shipped',
    cancelled: '✗ Your order has been cancelled',
    refunded: '💰 Your order has been refunded'
  };

  const statusColors = {
    pending: '#9ca3af',
    processing: '#3b82f6',
    shipped: '#f59e0b',
    delivered: '#10b981',
    completed: '#f59e0b',
    cancelled: '#ef4444',
    refunded: '#6366f1'
  };

  const statusDescriptions = {
    pending: 'Your order has been received and is waiting to be processed.',
    processing: 'Your order is being prepared at our warehouse. We\'re getting it ready to ship!',
    shipped: 'Your order is on the way! The package has been picked up by the carrier.',
    in_transit: 'Your package is in transit and on its way to you.',
    arriving: 'Your package is out for delivery today! We expect it to arrive soon.',
    delivered: 'Your order has been delivered. Thank you for your purchase!',
    completed: 'Your order has been shipped! Track your package with the tracking number below.',
    cancelled: 'Your order has been cancelled. Please contact support for more information.',
    refunded: 'Your order has been refunded. The amount will appear in your account soon.'
  };

  const orderHeaderHtml = `
    <div style="background: linear-gradient(135deg, ${statusColors[status] || '#3b82f6'} 0%, rgba(0,0,0,0.15) 100%); color: white; padding: 40px 30px; text-align: center; border-radius: 8px 8px 0 0;">
      <h1 style="margin: 0; font-size: 28px; font-weight: bold;">${statusMessages[status]}</h1>
      <div style="margin: 20px 0 0 0; font-size: 16px; opacity: 0.9;">Order #<span style="font-family: monospace; font-weight: bold; letter-spacing: 2px;">${orderNumber}</span></div>
    </div>
  `;

  const trackingSection = trackingNumber ? `
    <div style="background: #ecfdf5; border: 2px solid #10b981; border-radius: 8px; padding: 20px; margin: 25px 0;">
      <div style="color: #065f46; margin-bottom: 12px;">
        <strong style="font-size: 16px;">📍 TRACKING NUMBER</strong>
      </div>
      <div style="background: white; padding: 12px; border-radius: 6px; text-align: center;">
        <span style="font-family: 'Courier New', monospace; font-size: 18px; font-weight: bold; letter-spacing: 2px; color: #10b981;">${trackingNumber}</span>
      </div>
      <p style="color: #047857; margin: 12px 0 0 0; font-size: 13px;">
        ✓ Use this number to track your shipment on our website or with the carrier
      </p>
    </div>
  ` : '';

  const statusProgressHtml = `
    <div style="margin: 30px 0;">
      <div style="color: #374151; font-weight: bold; margin-bottom: 15px;">Order Journey:</div>
      <div style="display: flex; justify-content: space-between; text-align: center;">
        <div style="flex: 1; padding: 0 5px;">
          <div style="background: ${['processing', 'shipped', 'in_transit', 'arriving', 'delivered', 'completed'].includes(status) ? '#10b981' : '#d1d5db'}; width: 40px; height: 40px; border-radius: 50%; margin: 0 auto 8px; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold;">🛒</div>
          <div style="font-size: 12px; color: #666;">Processing</div>
        </div>
        <div style="flex: 0.5; display: flex; align-items: center; justify-content: center; padding-bottom: 20px;">
          <div style="height: 2px; width: 100%; background: ${['shipped', 'in_transit', 'arriving', 'delivered', 'completed'].includes(status) ? '#10b981' : '#d1d5db'};"></div>
        </div>
        <div style="flex: 1; padding: 0 5px;">
          <div style="background: ${['shipped', 'in_transit', 'arriving', 'delivered', 'completed'].includes(status) ? '#10b981' : '#d1d5db'}; width: 40px; height: 40px; border-radius: 50%; margin: 0 auto 8px; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold;">📦</div>
          <div style="font-size: 12px; color: #666;">Shipped</div>
        </div>
        <div style="flex: 0.5; display: flex; align-items: center; justify-content: center; padding-bottom: 20px;">
          <div style="height: 2px; width: 100%; background: ${['arriving', 'delivered', 'completed'].includes(status) || status === 'shipping' ? '#10b981' : '#d1d5db'};"></div>
        </div>
        <div style="flex: 1; padding: 0 5px;">
          <div style="background: ${['arriving', 'delivered', 'completed'].includes(status) ? '#10b981' : '#d1d5db'}; width: 40px; height: 40px; border-radius: 50%; margin: 0 auto 8px; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold;">🚗</div>
          <div style="font-size: 12px; color: #666;">Arriving</div>
        </div>
        <div style="flex: 0.5; display: flex; align-items: center; justify-content: center; padding-bottom: 20px;">
          <div style="height: 2px; width: 100%; background: ${['delivered', 'completed'].includes(status) ? '#10b981' : '#d1d5db'};"></div>
        </div>
        <div style="flex: 1; padding: 0 5px;">
          <div style="background: ${['delivered', 'completed'].includes(status) ? '#10b981' : '#d1d5db'}; width: 40px; height: 40px; border-radius: 50%; margin: 0 auto 8px; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold;">✅</div>
          <div style="font-size: 12px; color: #666;">Delivered</div>
        </div>
      </div>
    </div>
  `;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; background: white;">
      ${orderHeaderHtml}

      <div style="padding: 40px 30px; background: white;">
        <p style="color: #374151; margin: 0 0 20px 0; font-size: 16px;">
          ${statusDescriptions[status] || 'Your order status has been updated.'}
        </p>

        ${trackingSection}

        <div style="background: #f9fafb; padding: 20px; border-radius: 8px; margin: 25px 0;">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
            <div>
              <div style="color: #999; font-size: 12px; margin-bottom: 4px;">ORDER NUMBER</div>
              <div style="color: #2563eb; font-weight: bold; font-family: monospace; font-size: 14px;">${orderNumber}</div>
            </div>
            <div>
              <div style="color: #999; font-size: 12px; margin-bottom: 4px;">STATUS</div>
              <div style="color: #10b981; font-weight: bold; font-size: 14px; text-transform: uppercase;">${status}</div>
            </div>
          </div>
        </div>

        ${statusProgressHtml}

        <div style="background: #eff6ff; border-left: 4px solid #3b82f6; padding: 16px; border-radius: 4px; margin: 25px 0;">
          <p style="margin: 0; color: #1e40af; font-size: 14px;">
            <strong>💡 Track Your Order:</strong> Visit our website and use your order number or tracking number in the Track Shipment page to get real-time updates on your delivery.
          </p>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">

        <div style="color: #6b7280; font-size: 13px; line-height: 1.6;">
          <p style="margin: 0 0 12px 0;">
            If you have any questions about your order or shipment, please contact our customer support team.
          </p>
          <p style="margin: 0;">
            <strong>Best regards,</strong><br>
            E-Shop Team
          </p>
        </div>
      </div>

      <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px; background: #f3f4f6;">
        <p style="margin: 0;">This is an automated email. Please do not reply to this message.</p>
      </div>
    </div>
  `;

  try {
    if (!emailReady || !transporter) {
      console.error('❌ Email transporter not ready');
      return false;
    }
    console.log('   ⏳ Sending email via Gmail...');
    const info = await transporter.sendMail({
      from: process.env.GMAIL_USER || 'E-Shop <noreply@eshop.com>',
      to: email,
      subject: `Order Update: ${orderNumber} - ${status.toUpperCase()}`,
      html
    });
    console.log(`✅ Status update email sent successfully!`);
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`📧 Preview email: ${previewUrl}`);
    }
    return true;
  } catch (error) {
    console.error('❌ Failed to send status email:', error.message);
    return false;
  }
}

// Send password reset email
async function sendPasswordResetEmail(email, firstName, resetToken) {
  try {
    if (!transporter) {
      console.error('⚠️ Email transporter not initialized');
      return false;
    }

    const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;

    const mailOptions = {
      from: `"E-Shop Support" <${process.env.GMAIL_USER || process.env.ETHEREAL_USER}>`,
      to: email,
      subject: '🔐 Password Reset Request - E-Shop',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; background: #f9f9f9; border-radius: 8px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
            .header h1 { margin: 0; font-size: 28px; }
            .content { background: white; padding: 30px; border-radius: 0 0 8px 8px; }
            .reset-button { background: #28a745; color: white; padding: 15px 40px; border-radius: 5px; text-decoration: none; display: inline-block; margin: 20px 0; font-weight: bold; font-size: 16px; }
            .reset-button:hover { background: #218838; }
            .warning { color: #d32f2f; font-size: 14px; margin-top: 20px; }
            .footer { color: #666; font-size: 12px; margin-top: 30px; text-align: center; }
            .copy-code { background: #f5f5f5; padding: 15px; border-radius: 5px; font-family: monospace; word-break: break-all; margin: 15px 0; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🔐 Password Reset Request</h1>
            </div>
            <div class="content">
              <p>Hi <strong>${firstName}</strong>,</p>
              <p>We received a request to reset your password. Click the button below to set a new password:</p>
              
              <center>
                <a href="${resetLink}" class="reset-button">Reset Your Password</a>
              </center>

              <p>Or copy this link in your browser:</p>
              <div class="copy-code">${resetLink}</div>

              <div class="warning">
                ⚠️ <strong>Important:</strong> This link will expire in 30 minutes for security reasons.
              </div>

              <p>If you didn't request a password reset, please ignore this email. Your account remains secure.</p>

              <div class="footer">
                <p>© 2026 E-Shop. All rights reserved.<br>
                <a href="https://e-shop.local" style="color: #667eea; text-decoration: none;">Visit E-Shop</a></p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✉️ Password reset email sent to ${email}`);
    
    if (process.env.NODE_ENV !== 'production') {
      console.log(`   Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
    }
    
    return true;
  } catch (error) {
    console.error('❌ Failed to send password reset email:', error.message);
    return false;
  }
}

/**
 * Send return request notification email
 */
async function sendReturnNotification(email, firstName, rmaNumber, orderNumber, reason) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="margin: 0; font-size: 28px;">Return Request Received ↩️</h1>
        <p style="margin: 8px 0 0 0; font-size: 16px;">We've received your return request</p>
      </div>

      <div style="background: white; padding: 40px; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
        <p style="color: #374151; margin-top: 0;">Hi ${firstName},</p>
        
        <p style="color: #6b7280; line-height: 1.6;">
          Thank you for submitting your return request. We've received it and will review it shortly.
        </p>

        <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; border-radius: 4px; margin: 20px 0;">
          <p style="margin: 0; color: #92400e;"><strong>RMA Number:</strong> <span style="font-size: 16px; color: #f97316;">${rmaNumber}</span></p>
          <p style="margin: 8px 0 0 0; color: #b45309; font-size: 14px;">Please keep this number for your records</p>
        </div>

        <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; color: #666;"><strong>Order Number:</strong> ${orderNumber}</p>
          <p style="margin: 8px 0; color: #666;"><strong>Return Reason:</strong></p>
          <p style="margin: 0; color: #6b7280; padding: 8px; border-left: 3px solid #f97316;">${reason}</p>
        </div>

        <div style="background: #ecfdf5; border-left: 4px solid #10b981; padding: 16px; border-radius: 4px; margin: 20px 0;">
          <p style="margin: 0; color: #065f46;"><strong>Next Steps:</strong></p>
          <ol style="margin: 8px 0 0 0; color: #047857; padding-left: 20px;">
            <li>We'll review your request within 24-48 hours</li>
            <li>If approved, you'll receive a return label via email</li>
            <li>Pack and ship your item using the provided label</li>
            <li>Your refund will be processed once we receive and inspect the item</li>
          </ol>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">

        <div style="color: #6b7280; font-size: 13px; line-height: 1.6;">
          <p style="margin: 0 0 12px 0;">
            If you have any questions, please contact our customer support team.
          </p>
          <p style="margin: 0;">
            <strong>Best regards,</strong><br>
            E-Shop Team
          </p>
        </div>
      </div>

      <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
        <p style="margin: 0;">This is an automated email. Please do not reply to this message.</p>
      </div>
    </div>
  `;

  try {
    if (!emailReady || !transporter) {
      console.error('❌ Email transporter not ready, skipping email');
      return false;
    }
    await transporter.sendMail({
      from: process.env.GMAIL_USER || 'E-Shop <noreply@eshop.com>',
      to: email,
      subject: `Return Request Received: ${rmaNumber}`,
      html
    });
    console.log(`✅ Return notification sent to ${email} (RMA: ${rmaNumber})`);
    return true;
  } catch (error) {
    console.error('❌ Failed to send return notification:', error.message);
    return false;
  }
}

/**
 * Send return approved email with return label details
 */
async function sendReturnApprovedEmail(email, firstName, rmaNumber, orderNumber) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="margin: 0; font-size: 28px;">Return Approved ✓</h1>
        <p style="margin: 8px 0 0 0; font-size: 16px;">Your return has been approved</p>
      </div>

      <div style="background: white; padding: 40px; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
        <p style="color: #374151; margin-top: 0;">Hi ${firstName},</p>
        
        <p style="color: #6b7280; line-height: 1.6;">
          Great news! Your return request has been approved. We've prepared a return label for you.
        </p>

        <div style="background: #dbeafe; border-left: 4px solid #3b82f6; padding: 16px; border-radius: 4px; margin: 20px 0;">
          <p style="margin: 0; color: #1e40af;"><strong>RMA Number:</strong> <span style="font-size: 16px; color: #2563eb;">${rmaNumber}</span></p>
          <p style="margin: 8px 0 0 0; color: #1e3a8a; font-size: 14px;">Order: ${orderNumber}</p>
        </div>

        <div style="background: #f0fdf4; border-left: 4px solid #10b981; padding: 16px; border-radius: 4px; margin: 20px 0;">
          <p style="margin: 0 0 12px 0; color: #065f46;"><strong>📦 Return Instructions:</strong></p>
          <ol style="margin: 0; color: #047857; padding-left: 20px;">
            <li>Download or print the return label (attached to this email or log into your account to view it)</li>
            <li>Pack the item securely in its original packaging if possible</li>
            <li>Affix the return label to the outside of the package</li>
            <li>Drop off at any participating carrier location</li>
            <li>We'll send you a tracking confirmation upon receipt</li>
          </ol>
        </div>

        <div style="background: fff7ed; border-left: 4px solid #f97316; padding: 16px; border-radius: 4px; margin: 20px 0;">
          <p style="margin: 0; color: #92400e;"><strong>⏱️ Important:</strong></p>
          <p style="margin: 8px 0 0 0; color: #b45309; font-size: 14px;">
            Please ship the item within 14 days to avoid complications with your return.
          </p>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">

        <div style="color: #6b7280; font-size: 13px; line-height: 1.6;">
          <p style="margin: 0 0 12px 0;">
            Questions? Check your account dashboard or contact our support team.
          </p>
          <p style="margin: 0;">
            <strong>Best regards,</strong><br>
            E-Shop Team
          </p>
        </div>
      </div>

      <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
        <p style="margin: 0;">This is an automated email. Please do not reply to this message.</p>
      </div>
    </div>
  `;

  try {
    if (!emailReady || !transporter) {
      console.error('❌ Email transporter not ready, skipping email');
      return false;
    }
    await transporter.sendMail({
      from: process.env.GMAIL_USER || 'E-Shop <noreply@eshop.com>',
      to: email,
      subject: `Return Approved: ${rmaNumber} - Download Your Label`,
      html
    });
    console.log(`✅ Return approval email sent to ${email} (RMA: ${rmaNumber})`);
    return true;
  } catch (error) {
    console.error('❌ Failed to send return approved email:', error.message);
    return false;
  }
}

/**
 * Send welcome email to new user
 */
async function sendWelcomeEmail(email, firstName) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="margin: 0; font-size: 28px;">🎉 Welcome to E-Shop!</h1>
        <p style="margin: 8px 0 0 0; font-size: 16px;">We're thrilled to have you</p>
      </div>

      <div style="background: white; padding: 40px; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
        <p style="color: #374151; margin-top: 0;">Hi ${firstName},</p>
        
        <p style="color: #666; line-height: 1.6; margin: 0 0 20px 0;">
          Welcome to E-Shop! Your account has been successfully created. We're excited to have you join our community of shoppers.
        </p>

        <div style="background: #f0fdf4; border-left: 4px solid #10b981; padding: 20px; border-radius: 4px; margin: 20px 0;">
          <p style="margin: 0 0 12px 0; color: #166534; font-weight: bold;">✓ What you can do now:</p>
          <ul style="margin: 8px 0 0 20px; color: #166534; line-height: 1.8;">
            <li>Browse our full product catalog</li>
            <li>Add items to your wishlist</li>
            <li>Track your orders</li>
            <li>Manage your account settings</li>
            <li>Get personalized recommendations</li>
          </ul>
        </div>

        <div style="text-align: center; margin: 30px 0;">
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/products" style="background: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
            Start Shopping
          </a>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">

        <p style="color: #6b7280; font-size: 13px; margin: 0;">
          Questions? Our support team is here to help.<br><br>
          <strong>Best regards,</strong><br>
          E-Shop Team
        </p>
      </div>

      <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
        <p style="margin: 0;">This is an automated email. Please do not reply to this message.</p>
      </div>
    </div>
  `;

  try {
    if (!emailReady || !transporter) {
      console.log('⚠️ Email service not ready');
      return false;
    }
    await transporter.sendMail({
      from: process.env.GMAIL_USER || 'E-Shop <noreply@eshop.com>',
      to: email,
      subject: '🎉 Welcome to E-Shop!',
      html
    });
    console.log(`✅ Welcome email sent to ${email}`);
    return true;
  } catch (error) {
    console.error('❌ Failed to send welcome email:', error.message);
    return false;
  }
}

/**
 * Send low-stock alert to admin
 */
async function sendLowStockAlert(email, productName, sku, currentStock, threshold) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="margin: 0; font-size: 28px;">⚠️ Low Stock Alert</h1>
      </div>

      <div style="background: white; padding: 40px; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
        <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 20px; border-radius: 4px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; color: #92400e; font-weight: bold;">📦 ${productName}</p>
          <p style="margin: 0; color: #b45309; font-size: 13px;">SKU: <span style="font-family: monospace;">${sku}</span></p>
        </div>

        <div style="background: #f9fafb; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
            <div>
              <div style="color: #999; font-size: 12px; margin-bottom: 4px;">CURRENT STOCK</div>
              <div style="color: #f59e0b; font-size: 28px; font-weight: bold;">${currentStock}</div>
            </div>
            <div>
              <div style="color: #999; font-size: 12px; margin-bottom: 4px;">THRESHOLD</div>
              <div style="color: #dc2626; font-size: 28px; font-weight: bold;">${threshold}</div>
            </div>
          </div>
        </div>

        <p style="color: #666; line-height: 1.6; margin: 20px 0;">
          The stock level for this product is below your configured threshold. Please consider restocking soon to avoid stockouts.
        </p>

        <div style="text-align: center; margin: 20px 0;">
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/admin/products" style="background: #f59e0b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
            Manage Inventory
          </a>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">

        <p style="color: #6b7280; font-size: 13px; margin: 0;">
          <strong>Best regards,</strong><br>
          E-Shop System
        </p>
      </div>
    </div>
  `;

  try {
    if (!emailReady || !transporter) {
      console.log('⚠️ Email service not ready');
      return false;
    }
    await transporter.sendMail({
      from: process.env.GMAIL_USER || 'E-Shop <noreply@eshop.com>',
      to: email,
      subject: `⚠️ Low Stock Alert: ${productName}`,
      html
    });
    console.log(`✅ Low-stock alert sent to ${email}`);
    return true;
  } catch (error) {
    console.error('❌ Failed to send low-stock alert:', error.message);
    return false;
  }
}

/**
 * Send review rejection notification
 */
async function sendReviewRejectionEmail(email, reviewTitle, productName, reason) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
        <h1 style="margin: 0; font-size: 28px;">Review Not Approved</h1>
      </div>

      <div style="background: white; padding: 40px; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
        <p style="color: #374151; margin-top: 0;">Thank you for submitting your review!</p>
        
        <p style="color: #666; line-height: 1.6; margin: 0 0 20px 0;">
          Unfortunately, your review for <strong>${productName}</strong> could not be published at this time.
        </p>

        <div style="background: #fee2e2; border-left: 4px solid #ef4444; padding: 16px; border-radius: 4px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0; color: #991b1b;"><strong>Review Title:</strong> ${reviewTitle}</p>
          <p style="margin: 0; color: #991b1b;"><strong>Reason:</strong></p>
          <p style="margin: 8px 0 0 0; color: #7f1d1d; background: white; padding: 12px; border-radius: 4px;">
            ${reason}
          </p>
        </div>

        <div style="background: #ecfdf5; border-left: 4px solid #10b981; padding: 16px; border-radius: 4px; margin: 20px 0;">
          <p style="margin: 0; color: #065f46;"><strong>What you can do:</strong></p>
          <ul style="margin: 8px 0 0 20px; color: #047857;">
            <li>Review the guidelines for helpful reviews</li>
            <li>Revise your comments and resubmit</li>
            <li>Contact support if you believe this was in error</li>
          </ul>
        </div>

        <p style="color: #6b7280; font-size: 13px; margin: 20px 0 0 0;">
          <strong>Best regards,</strong><br>
          E-Shop Review Team
        </p>
      </div>
    </div>
  `;

  try {
    if (!emailReady || !transporter) {
      console.log('⚠️ Email service not ready');
      return false;
    }
    await transporter.sendMail({
      from: process.env.GMAIL_USER || 'E-Shop <noreply@eshop.com>',
      to: email,
      subject: `Review Update: "${reviewTitle}"`,
      html
    });
    console.log(`✅ Review rejection email sent to ${email}`);
    return true;
  } catch (error) {
    console.error('❌ Failed to send review rejection email:', error.message);
    return false;
  }
}

/**
 * Send back-in-stock notification email
 */
async function sendBackInStockEmail(email, firstName, productName, productId) {
  try {
    const productUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/products/${productId}`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #1e40af; margin: 0;">📦 Back in Stock!</h1>
        </div>

        <div style="background-color: #f0f9ff; border-left: 4px solid #0284c7; padding: 15px; margin-bottom: 20px;">
          <p style="margin: 0; font-size: 16px;">Hi ${firstName},</p>
          <p style="margin: 10px 0 0 0; font-size: 16px;">
            Great news! <strong>${productName}</strong> is back in stock!
          </p>
        </div>

        <p style="font-size: 14px; color: #6b7280; margin: 20px 0;">
          This item was on your back-in-stock watchlist. Don't miss out—shop it now before it sells out again!
        </p>

        <div style="text-align: center; margin: 30px 0;">
          <a href="${productUrl}" style="display: inline-block; background-color: #1e40af; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; font-size: 16px;">
            View Product
          </a>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">

        <p style="font-size: 12px; color: #9ca3af; text-align: center;">
          You received this email because you subscribed to back-in-stock notifications.<br>
          This item will not trigger future notifications.
        </p>
      </div>
    `;

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@ecommerce.com',
      to: email,
      subject: `${productName} is Back in Stock!`,
      html
    });

    console.log(`✅ Back-in-stock notification sent to ${email} for ${productName}`);
    return true;
  } catch (error) {
    console.error('❌ Failed to send back-in-stock email:', error.message);
    return false;
  }
}

/**
 * Send gift card purchase notification to recipient
 */
async function sendGiftCardEmail(email, recipientName, senderName, giftCardCode, amount, message = null) {
  try {
    const redeemUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/gift-cards/redeem`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="color: #1e40af; margin: 0;">🎁 You've Received a Gift Card!</h1>
        </div>

        <div style="background-color: #f0f9ff; border-left: 4px solid #0284c7; padding: 15px; margin-bottom: 20px;">
          <p style="margin: 0; font-size: 16px;">Hi ${recipientName},</p>
          <p style="margin: 10px 0 0 0; font-size: 16px;">
            <strong>${senderName}</strong> sent you a gift card worth <strong>$${parseFloat(amount).toFixed(2)}</strong>!
          </p>
        </div>

        ${message ? `
          <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 15px; margin-bottom: 20px;">
            <p style="margin: 0; font-size: 14px; font-style: italic; color: #666;">
              "${message}"
            </p>
          </div>
        ` : ''}

        <div style="background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p style="margin: 0 0 10px 0; font-size: 12px; color: #666; text-transform: uppercase; letter-spacing: 1px;">Gift Card Code</p>
          <p style="margin: 0; font-size: 20px; font-weight: bold; font-family: monospace; letter-spacing: 2px;">
            ${giftCardCode}
          </p>
        </div>

        <p style="font-size: 14px; color: #6b7280; margin: 20px 0; text-align: center;">
          Use this code at checkout to apply the gift card to your purchase.
        </p>

        <div style="text-align: center; margin: 30px 0;">
          <a href="${redeemUrl}" style="display: inline-block; background-color: #1e40af; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; font-size: 16px;">
            Start Shopping
          </a>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">

        <p style="font-size: 12px; color: #9ca3af; text-align: center;">
          This gift card is valid for 1 year from the date of purchase.<br>
          Gift card balance cannot be refunded or exchanged for cash.
        </p>
      </div>
    `;

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@ecommerce.com',
      to: email,
      subject: `You've Received a $${parseFloat(amount).toFixed(2)} Gift Card!`,
      html
    });

    console.log(`✅ Gift card email sent to ${email}`);
    return true;
  } catch (error) {
    console.error('❌ Failed to send gift card email:', error.message);
    return false;
  }
}

module.exports = {
  sendOrderConfirmation,
  sendOrderStatusUpdate,
  sendPasswordResetEmail,
  sendReturnNotification,
  sendReturnApprovedEmail,
  sendWelcomeEmail,
  sendLowStockAlert,
  sendReviewRejectionEmail,
  sendBackInStockEmail,
  sendGiftCardEmail,
  initializeTransporter
};
