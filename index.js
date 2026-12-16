import express from 'express'
import cors from 'cors'
import 'dotenv/config' 
import { MongoClient } from 'mongodb';

const port = process.env.PORT || 8000

const app = express()

// middleware
app.use(express.json())
app.use(cors())


const client = new MongoClient(`mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.hlv9ew9.mongodb.net/`);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

const connectedClient = connectToMongoDB()
const database = connectedClient.db('fixmate')
const users = database.collection('user')
const services = database.collection('services')


app.get('/', (req, res) => {
    res.send('Server is running')
})

app.get('/users', async(req, res) => {
    const result = await users.find({}).toArray()
    res.send(result)
})

app.post('/service', async (req, res) => {
    const service = req.body
    const result = await services.insertOne(service)
    res.send(result)
})

app.listen(port, () => {
    console.log(`Server is running on: http://localhost:${port}`);
})