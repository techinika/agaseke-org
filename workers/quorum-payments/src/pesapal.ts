interface PesapalToken {
  token: string;
  expiryTimestamp: number;
}

export interface PesapalInitiateParams {
  id: string;
  amount: number;
  currency: string;
  description: string;
  callbackUrl: string;
  notificationId: string;
  billingAddress: {
    email_address?: string;
    phone_number?: string;
    first_name?: string;
    last_name?: string;
    country_code?: string;
  };
}

export interface PesapalInitiateResponse {
  order_tracking_id: string;
  merchant_reference: string;
  redirect_url: string;
  error: unknown;
  status: string;
}

export interface PesapalTransaction {
  payment_method: string;
  amount: number;
  created_date: string;
  confirmation_code: string;
  payment_status_description: string;
  description: string;
  message: string;
  payment_account: string;
  call_back_url: string;
  status_code: number;
  merchant_reference: string;
  currency: string;
  error: unknown;
  status: string;
}

let cachedToken: PesapalToken | null = null;

export async function getPesapalToken(baseUrl: string, consumerKey: string, consumerSecret: string, forceRefresh = false): Promise<string> {
  // Maintain a 60s expiry safety buffer so cached tokens never fail mid-flight
  if (!forceRefresh && cachedToken && Date.now() < cachedToken.expiryTimestamp - 60_000) {
    return cachedToken.token;
  }

  const res = await fetch(`${baseUrl}/api/Auth/RequestToken`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ consumer_key: consumerKey, consumer_secret: consumerSecret }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`PesaPal token request failed: ${res.status} ${errorBody.slice(0, 300)}`);
  }

  const data = (await res.json()) as { token?: string; expiryDate?: string; error?: { message?: string } };
  if (data.error || !data.token) {
    throw new Error(`PesaPal token error: ${data.error?.message || 'unknown'}`);
  }

  const expiryMs = data.expiryDate ? new Date(data.expiryDate).getTime() : Date.now() + 5 * 60_000;
  cachedToken = { token: data.token, expiryTimestamp: Number.isFinite(expiryMs) ? expiryMs : Date.now() + 5 * 60_000 };
  return data.token;
}

export async function initiatePayment(
  baseUrl: string,
  consumerKey: string,
  consumerSecret: string,
  params: PesapalInitiateParams
): Promise<PesapalInitiateResponse> {
  const submit = async (token: string) =>
    fetch(`${baseUrl}/api/Transactions/SubmitOrderRequest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        id: params.id,
        currency: params.currency,
        amount: params.amount,
        description: params.description,
        callback_url: params.callbackUrl,
        notification_id: params.notificationId,
        billing_address: params.billingAddress,
      }),
    });

  let token = await getPesapalToken(baseUrl, consumerKey, consumerSecret);
  let res = await submit(token);

  if (res.status === 401) {
    cachedToken = null;
    token = await getPesapalToken(baseUrl, consumerKey, consumerSecret, true);
    res = await submit(token);
  }

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`PesaPal payment initiation failed: ${res.status} ${errorBody.slice(0, 300)}`);
  }

  const data = (await res.json()) as PesapalInitiateResponse;
  if (data.error || !data.redirect_url) {
    throw new Error(`PesaPal initiation error: ${JSON.stringify(data.error || 'No redirect URL')}`);
  }

  return data;
}

export async function verifyTransaction(
  baseUrl: string,
  consumerKey: string,
  consumerSecret: string,
  orderTrackingId: string
): Promise<PesapalTransaction> {
  const verify = async (token: string) =>
    fetch(
      `${baseUrl}/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(orderTrackingId)}`,
      {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }
    );

  let token = await getPesapalToken(baseUrl, consumerKey, consumerSecret);
  let res = await verify(token);

  if (res.status === 401) {
    cachedToken = null;
    token = await getPesapalToken(baseUrl, consumerKey, consumerSecret, true);
    res = await verify(token);
  }

  if (!res.ok) {
    throw new Error(`PesaPal verification failed: ${res.status}`);
  }

  return res.json() as Promise<PesapalTransaction>;
}
