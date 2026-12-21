import express from 'express'
import cors from 'cors'
import 'dotenv/config'
import { MongoClient } from 'mongodb';

const app = express()
const port = process.env.PORT || 8000

app.use(express.json())
app.use(cors())


const client = new MongoClient(process.env.MONGODB_CLIENT);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

const mongoConnection = await connectToMongoDB()
const db = mongoConnection.db('fixmate')
const userCollection = db.collection('user')
const serviceCollection = db.collection('services')

app.get('/', (req, res) => {
    res.send('Hello world')
})

app.get('/user', async (req, res) => {
    const result = await userCollection.find().toArray()
    res.send(result)
})

app.post('/add-service', async (req, res) => {
    const data = req.body
    const result=  await serviceCollection.insertOne(data)
    res.send(result)
})

// GET /services            -> all services
// GET /services?technicianEmail=... -> only that technician's services
app.get('/services', async (req, res) => {
    const { technicianEmail } = req.query

    const query = technicianEmail ? { technicianEmail } : {}

    const result = await serviceCollection.find(query).toArray()

    res.send(result)
})

app.listen(port, () => {
    console.log(`Server is running at: http://localhost:${port}`);
})