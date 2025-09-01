import mongoose from 'mongoose';

export async function connectTestDB(mongoUri?: string): Promise<void> {
  try {
    const uri = mongoUri || process.env.MONGODB_URI || 'mongodb://localhost:27017/test-db';
    await mongoose.connect(uri);
  } catch (error) {
    console.error('Failed to connect to test database:', error);
    throw error;
  }
}

export async function disconnectTestDB(): Promise<void> {
  try {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  } catch (error) {
    console.error('Failed to disconnect test database:', error);
  }
}

export async function clearTestDB(): Promise<void> {
  try {
    const collections = mongoose.connection.collections;
    for (const key in collections) {
      await collections[key].deleteMany({});
    }
  } catch (error) {
    console.error('Failed to clear test database:', error);
  }
}