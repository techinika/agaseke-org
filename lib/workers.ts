export const WORKERS = {
  payments: {
    url: process.env.NEXT_PUBLIC_QUORUM_PAYMENTS_URL || 'http://localhost:8787',
  },
  uploads: {
    url: process.env.NEXT_PUBLIC_QUORUM_UPLOADS_URL || 'http://localhost:8788',
  },
  comm: {
    url: process.env.NEXT_PUBLIC_QUORUM_COMM_URL || 'http://localhost:8790',
  },
  subscriptions: {
    url: process.env.NEXT_PUBLIC_QUORUM_SUBSCRIPTIONS_URL || 'http://localhost:8791',
  },
} as const;
