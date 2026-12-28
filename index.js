import express from 'express'
import cors from 'cors'
import 'dotenv/config'
import { MongoClient, ObjectId } from 'mongodb';
import Stripe from 'stripe';

const app = express()

const stripe = process.env.STRIPE_SECRET_KEY
    ? new Stripe(process.env.STRIPE_SECRET_KEY)
    : null
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000'
const port = process.env.PORT || 8000

app.use(express.json())
app.use(cors())


// Reuse one client across warm serverless invocations instead of
// opening a new connection pool per request on Vercel.
const client = globalThis.__mongoClient ??= new MongoClient(process.env.MONGODB_CLIENT, { maxPoolSize: 5 });

export async function connectToMongoDB() {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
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

app.get('/bookings', async (req, res) => {
    res.send(await requestCollection.find().sort({ _id: -1 }).toArray())
})

app.get('/payments', async (req, res) => {
    res.send(await paymentCollection.find().sort({ paidAt: -1 }).toArray())
})

app.get('/payments/:customerEmail', async (req, res) => {
    const result = await paymentCollection.find({ customerEmail: req.params.customerEmail }).sort({ paidAt: -1 }).toArray()
    res.send(result)
})

// --- Stripe Checkout (no webhook) -------------------------------------------
// Flow: create a Checkout Session -> redirect to Stripe -> on return the
// success page calls /verify-payment, which re-checks the session with
// Stripe before recording anything. The amount always comes from the
// booking on the server, never from the client.

const toCents = (dollars) => Math.round(Number(dollars) * 100)

async function getPayableBooking(bookingId) {
    if (!bookingId || !ObjectId.isValid(bookingId)) return { error: [400, 'Invalid booking id'] }
    const booking = await requestCollection.findOne({ _id: new ObjectId(bookingId) })
    if (!booking) return { error: [404, 'Booking not found'] }
    if (booking.status === 'completed') return { error: [409, 'This booking is already paid.'] }
    if (booking.status === 'cancled' || booking.status === 'cancelled') {
        return { error: [409, 'This booking was cancelled.'] }
    }
    if (!toCents(booking.price)) return { error: [400, 'Booking has no valid price.'] }
    return { booking }
}

app.post('/create-checkout-session', async (req, res) => {
    if (!stripe) return res.status(500).send({ message: 'Stripe is not configured on the server.' })

    const { bookingId } = req.body
    const { booking, error } = await getPayableBooking(bookingId)
    if (error) return res.status(error[0]).send({ message: error[1] })

    try {
        const session = await stripe.checkout.sessions.create({
            mode: 'payment',
            allowed_payment_method_types: ['card'],
            line_items: [{
                quantity: 1,
                price_data: {
                    currency: 'usd',
                    unit_amount: toCents(booking.price),
                    product_data: { name: booking.title || 'FixMate service' }
                }
            }],
            success_url: `${CLIENT_URL}/dashboard/customer/bookings/payment/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${CLIENT_URL}/dashboard/customer/bookings/payment/${bookingId}?canceled=1`,
            metadata: { bookingId },
            payment_intent_data: { metadata: { bookingId } }
        })
        res.send({ url: session.url, sessionId: session.id })
    } catch (err) {
        console.error('Stripe checkout session failed:', err.message)
        res.status(502).send({ message: 'Could not start Stripe checkout. Please try again.' })
    }
})

// Called once, when the customer returns from Stripe. Verifies the session
// directly with Stripe (no webhook) and is safe to call more than once.
app.post('/verify-payment', async (req, res) => {
    if (!stripe) return res.status(500).send({ message: 'Stripe is not configured on the server.' })

    const { sessionId } = req.body
    if (!sessionId) return res.status(400).send({ message: 'sessionId is required' })

    let session
    try {
        session = await stripe.checkout.sessions.retrieve(sessionId)
    } catch {
        return res.status(404).send({ message: 'Stripe checkout session not found.' })
    }

    if (session.payment_status !== 'paid') {
        return res.status(402).send({ message: 'Payment has not completed on Stripe yet.' })
    }

    const bookingId = session.metadata?.bookingId
    if (!bookingId || !ObjectId.isValid(bookingId)) {
        return res.status(400).send({ message: 'Session has no valid booking.' })
    }

    // Repeat verify of an already-recorded session: return it, don't duplicate.
    const existing = await paymentCollection.findOne({ stripeCheckoutSessionId: sessionId })
    if (existing) {
        return res.send({ acknowledged: true, paymentId: existing._id, amount: existing.amount, status: 'paid' })
    }

    const booking = await requestCollection.findOne({ _id: new ObjectId(bookingId) })
    if (!booking) return res.status(404).send({ message: 'Booking not found' })
    if (booking.status === 'completed') {
        return res.status(409).send({ message: 'This booking is already paid.' })
    }
    if (booking.status === 'cancled' || booking.status === 'cancelled') {
        return res.status(409).send({ message: 'This booking was cancelled.' })
    }
    if (session.amount_total !== toCents(booking.price)) {
        return res.status(400).send({ message: 'Paid amount does not match the booking price.' })
    }

    const payment = {
        bookingId,
        serviceId: booking.serviceId,
        title: booking.title,
        amount: booking.price,
        currency: 'USD',
        method: 'stripe',
        stripeCheckoutSessionId: session.id,
        stripePaymentIntentId: session.payment_intent || null,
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



// Vercel invokes the exported app as a serverless function; only bind a
// port for local / traditional Node hosting.
export default app

if (process.env.VERCEL !== '1') {
    app.listen(port, () => {
        console.log(`Server is running at: http://localhost:${port}`);
    })
}