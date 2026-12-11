// MongoDB Connection configuration using Mongoose
const mongoose = require('mongoose');

async function connectDB(uri) {
  try {
    if (mongoose.connection.readyState === 1) {
      return mongoose.connection;
    }

    const mongoUri = uri || process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error('MONGODB_URI is not defined');
    }

    // In production autoIndex is disabled so startup is fast and indexes are managed via syncIndexes
    const isProduction = process.env.NODE_ENV === 'production';
    mongoose.set('autoIndex', !isProduction);

    const connection = await mongoose.connect(mongoUri);
    console.log(`[DB] Connected to MongoDB host: ${connection.connection.host}`);
    return connection;
  } catch (error) {
    console.error(`[DB ERROR] Failed to connect to MongoDB: ${error.message}`);
    throw error;
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
}

module.exports = {
  connectDB,
  disconnectDB
};
