import checkoutNodeJssdk from '@paypal/checkout-server-sdk';

export function getPayPalClient(){
  const mode = process.env.PAYPAL_MODE || 'sandbox';
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if(!clientId || !clientSecret) throw new Error('Missing PayPal credentials');
  const environment = mode === 'live'
    ? new checkoutNodeJssdk.core.LiveEnvironment(clientId, clientSecret)
    : new checkoutNodeJssdk.core.SandboxEnvironment(clientId, clientSecret);
  return new checkoutNodeJssdk.core.PayPalHttpClient(environment);
}

export async function createOrder({ amount, currency='USD', description, return_url, cancel_url }){
  const client = getPayPalClient();
  const request = new checkoutNodeJssdk.orders.OrdersCreateRequest();
  request.prefer('return=representation');
  request.requestBody({
    intent: 'CAPTURE',
    purchase_units: [{ amount: { currency_code: currency, value: amount }, description }],
    application_context: {
      brand_name: 'Giftora',
      landing_page: 'NO_PREFERENCE',
      user_action: 'PAY_NOW',
      return_url,
      cancel_url
    }
  });
  const response = await client.execute(request);
  return response.result;
}

export async function captureOrder(orderId){
  const client = getPayPalClient();
  const request = new checkoutNodeJssdk.orders.OrdersCaptureRequest(orderId);
  request.requestBody({});
  const response = await client.execute(request);
  return response.result;
}