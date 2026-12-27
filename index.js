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
const requestCollection = db.collection('request')
const paymentCollection = db.collection('payments')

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

app.get('/requests/:technicianEmail', async (req, res) => {
    const { technicianEmail } = req.params
    const results = await requestCollection.find({ technicianEmail: technicianEmail }).toArray()
    const filteredResult = results.filter((item)=>item.status == 'pending') 
    res.send(filteredResult)
})

app.post('/request', async (req, res) => {
    const data = req.body
    const result = await requestCollection.insertOne(data)
    res.send(result)
})

app.patch('/request/:id', async (req, res) => {
    const {id} = req.params
    const result = await requestCollection.updateOne({ _id: new ObjectId(id) }, {$set:{status: 'in progress'}})
    res.send(result)
})

app.patch('/request/cancleRequest/:id', async(req, res) => {
    const {id} = req.params
    const result = await requestCollection.updateOne({ _id: new ObjectId(id) }, { $set: {status: 'cancled'} })
    res.send(result)
})

app.delete('/request/:id', async (req, res) => {
    const {id} = req.params
    const result = await requestCollection.deleteOne({_id: new ObjectId(id) })
    res.send(result)
    console.log(result);
    
})

app.get('/in-progress/:technicianEmail', async (req, res) => {
    const { technicianEmail } = req.params
    const results = await requestCollection.find({ technicianEmail: technicianEmail }).toArray()
    const filteredResult = results.filter((item)=>item.status == 'in progress') 
    res.send(filteredResult)
})

app.get('/my-bookings/:customerEmail', async (req, res) => {
    const { customerEmail } = req.params
    const result = await requestCollection.find({ userEmail: customerEmail }).toArray()
    res.send(result)
})

app.get('/request/:id', async (req, res) => {
    const { id } = req.params
    if (!ObjectId.isValid(id)) {
        return res.status(400).send({ message: 'Invalid booking id' })
    }
    const result = await requestCollection.findOne({ _id: new ObjectId(id) })
    if (!result) {
        return res.status(404).send({ message: 'Booking not found' })
    }
    res.send(result)
})

// Records a payment for a booking and marks the booking as completed.
app.post('/payments', async (req, res) => {
    const { bookingId, amount, method, cardLast4 } = req.body

    if (!bookingId || amount === undefined) {
        return res.status(400).send({ message: 'bookingId and amount are required' })
    }
    if (!ObjectId.isValid(bookingId)) {
        return res.status(400).send({ message: 'Invalid booking id' })
    }

    const booking = await requestCollection.findOne({ _id: new ObjectId(bookingId) })
    if (!booking) {
        return res.status(404).send({ message: 'Booking not found' })
    }
    if (booking.status === 'completed') {
        return res.status(409).send({ message: 'This booking is already paid.' })
    }

    const payment = {
        bookingId,
        serviceId: booking.serviceId,
        title: booking.title,
        amount: Number(amount),
        currency: 'USD',
        method: method || 'card',
        cardLast4: cardLast4 || null,
        customerEmail: booking.userEmail,
        technicianEmail: booking.technicianEmail,
        status: 'paid',
        paidAt: new Date()
    }

    const paymentResult = await paymentCollection.insertOne(payment)

    await requestCollection.updateOne(
        { _id: new ObjectId(bookingId) },
        {
            $set: {
                status: 'completed',
                paymentId: paymentResult.insertedId,
                paidAt: payment.paidAt
            }
        }
    )

    res.send({
        acknowledged: true,
        paymentId: paymentResult.insertedId,
        amount: payment.amount,
        status: 'paid'
    })
})



app.listen(port, () => {
    console.log(`Server is running at: http://localhost:${port}`);
})