import express from 'express'
import cors from 'cors'
import 'dotenv/config' 

const port = process.env.PORT || 8000

const app = express()

app.get('/', (req, res) => {
    res.send('Server is running')
})

app.listen(port, () => {
    console.log(`Server is running on: http://localhost:${port}`);
})