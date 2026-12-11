import mongoose from 'mongoose';

const localMongoUri = 'mongodb://127.0.0.1:27017/servoryx_local';

export async function connectDatabase(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI ?? localMongoUri;
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
  console.log(`MongoDB connected (${mongoose.connection.name})`);
}

export { localMongoUri };
