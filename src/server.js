const app = require('./app');
const redis = require('./lib/redis');
require('dotenv').config();

const PORT = process.env.PORT || 3000;

app.listen(PORT, async () => {
    console.log(`🚀 QuickBite API running on port ${PORT}`);
    console.log(`📂 DB URL: ${process.env.DATABASE_URL ? 'Configured' : 'Missing!'}`);
    console.log(`🛠️ Mode: ${process.env.NODE_ENV || 'development'}`);
    
    // Test Redis connection
    try {
        await redis.ping();
        console.log('✅ Redis connected');
    } catch (err) {
        console.error('❌ Redis connection failed:', err.message);
    }
    
    console.log('----------------------------------------------------');
    console.log('💡 Start worker: npm run worker');
    console.log('----------------------------------------------------');
});
