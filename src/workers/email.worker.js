const { Worker } = require('bullmq');
const Redis = require('ioredis');
const emailService = require('../lib/emailService');
require('dotenv').config();

const connection = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: null
});

const worker = new Worker(
  'email',
  async (job) => {
    const { orderId, email } = job.data;
    console.log(`[Worker] Processing email job ${job.id} for order ${orderId}`);
    
    await emailService.sendConfirmation(orderId, email);
    
    return { orderId, email, sentAt: new Date() };
  },
  {
    connection,
    concurrency: 5
  }
);

worker.on('completed', (job) => {
  console.log(`[Worker] ✅ Job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`[Worker] ❌ Job ${job?.id} failed:`, err.message);
});

console.log('🔄 Email worker started');

process.on('SIGTERM', async () => {
  await worker.close();
  process.exit(0);
});
