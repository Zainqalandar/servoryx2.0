import 'dotenv/config';
import { app } from './app';
import { connectDatabase } from './configs/database';

const port = Number(process.env.PORT ?? 3000);

async function startServer(): Promise<void> {
  try {
    await connectDatabase();
    app.listen(port, '0.0.0.0', () => {
      console.log(`Servoryx API listening on http://localhost:${port}`);
    });
  } catch (error) {
    console.error('Could not connect to local MongoDB. Start it with `docker compose up -d mongo`.', error);
    process.exitCode = 1;
  }
}

void startServer();
