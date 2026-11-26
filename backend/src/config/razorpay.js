import crypto from 'node:crypto';
export const razorpayConfigured=Boolean(process.env.RAZORPAY_KEY_ID&&process.env.RAZORPAY_KEY_SECRET);
export async function createGatewayOrder({amount,receipt}){if(!razorpayConfigured){const e=new Error('Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');e.statusCode=503;throw e;}const auth=Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');const response=await fetch('https://api.razorpay.com/v1/orders',{method:'POST',headers:{Authorization:`Basic ${auth}`,'Content-Type':'application/json'},body:JSON.stringify({amount:Math.round(amount*100),currency:'INR',receipt})});const data=await response.json();if(!response.ok){const e=new Error(data.error?.description||'Unable to create payment order');e.statusCode=502;throw e;}return data;}
export function verifyPaymentSignature(orderId,paymentId,signature){const expected=crypto.createHmac('sha256',process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');return typeof signature==='string'&&signature.length===expected.length&&crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(signature));}

export async function fetchGatewayPayment(paymentId) {
  if (!razorpayConfigured) {
    const error = new Error('Razorpay is not configured'); error.statusCode = 503; throw error;
  }
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, { headers: { Authorization: `Basic ${auth}` } });
  const data = await response.json();
  if (!response.ok) { const error = new Error(data.error?.description || 'Unable to verify payment status'); error.statusCode = 502; throw error; }
  return data;
}

export async function createGatewayRefund({ paymentId, amount, receipt }) {
  if (!razorpayConfigured) {
    const error = new Error('Razorpay is not configured'); error.statusCode = 503; throw error;
  }
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: Math.round(amount * 100), receipt, speed: 'normal' })
  });
  const data = await response.json();
  if (!response.ok) { const error = new Error(data.error?.description || 'Unable to create gateway refund'); error.statusCode = response.status === 400 ? 409 : 502; throw error; }
  return data;
}
