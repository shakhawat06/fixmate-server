import express from 'express'
import cors from 'cors'
import 'dotenv/config'
import { MongoClient, ObjectId } from 'mongodb';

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

app.get('/users', async (req, res) => {
    const result = await userCollection.find().toArray()
    res.send(result)
})

app.post('/add-service', async (req, res) => {
    const data = req.body
    const result = await serviceCollection.insertOne(data)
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

app.get('/services/:id', async (req, res) => {
    const { id } = await req.params
    const result = await serviceCollection.findOne({ _id: new ObjectId(id) })
    res.send(result)
})

app.patch('/services/:id', async (req, res) => {
    const { _id, ...data } = await req.body
    const { id } = await req.params

    const result = await serviceCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: data }
    )
    res.json(result)
})

app.listen(port, () => {
    console.log(`Server is running at: http://localhost:${port}`);
})