const express = require('express')
const cors = require('cors')
const app = express()
const port = process.env.PORT || 3000;
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
require('dotenv').config()

const admin = require("firebase-admin");

const decoded = Buffer.from(process.env.FB_SERVICE_KEY,'base64').toString('utf8')
const serviceAccount = JSON.parse(decoded)

app.use(cors())
app.use(express.json())

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});


const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.a2iwzfm.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;


// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});


// middleware/auth.js

const verifyFirebaseToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    const idToken = authHeader.split(' ')[1];

    try {
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        req.firebaseUser = decodedToken; // You can access user info like uid, email, etc.
        next();
    } catch (error) {
        return res.status(401).json({ message: 'Unauthorized: Invalid token from catch' });
    }
};

async function run() {
    try {
        // Connect the client to the server	(optional starting in v4.7)
        await client.connect();


        const foodsCollection = client.db('foodShearing').collection('foods')

        // food add api 
        app.post('/add-food', async (req, res) => {
            const query = req.body;
            const result = await foodsCollection.insertOne(query)
            res.send(result)
        })

        // available food api 
        app.get('/available-food', async (req, res) => {
            const data = await foodsCollection.find({ status: 'available' }).toArray();
            res.send(data)
        })

        //featured books api 
        app.get('/featured-foods', async (req, res) => {
            const data = await foodsCollection.aggregate([
                {
                    $match: { status: 'available' }
                },
                {
                    $addFields: {
                        quantityNumber: { $toInt: "$quantity" }
                    }
                },
                {
                    $sort: { quantityNumber: -1 }
                },
                { $limit: 6 }
            ]).toArray();

            res.send(data);
        });

        //my foods api
        app.get('/my-foods', verifyFirebaseToken, async (req, res) => {
            const query = { donorEmail: req.firebaseUser.email }
            const data = await foodsCollection.find(query).toArray();
            res.send(data)
        })


        // Foods api
        app.get('/foods', async (req, res) => {
            const cursor = foodsCollection.find()
            const result = await cursor.toArray()
            res.send(result)

        })

        //food details api
        app.get('/foods/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) }
            const result = await foodsCollection.findOne(query)
            res.send(result)
        })

        //requested api
        app.patch('/requested/:id', verifyFirebaseToken, async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const updateDoc = {
                $set: {
                    status: 'requested',
                    requestedBy: req.firebaseUser.email,
                },
            };
            const result = await foodsCollection.updateOne(query, updateDoc);
            res.send(result);
        });

        //// Get all requested foods for a specific user
        app.get('/my-requests', verifyFirebaseToken, async (req, res) => {
            const email = req.query.email;
            const query = { requestedBy: email };
            const result = await foodsCollection.find(query).toArray();
            res.send(result);
        });

        //deleted food
        app.delete('/foods/:id', verifyFirebaseToken, async (req, res) => {
            const id = req.params.id;
            const filter = { _id: new ObjectId(id) };
            const result = await foodsCollection.deleteOne(filter);
            res.send(result);

        });

        //update food
        app.put('/foods/:id', verifyFirebaseToken, async (req, res) => {
                const id = req.params.id;
                const { foodName, quantity  } = req.body;
                const filter = { _id: new ObjectId(id) };
                const updateDoc = {
                    $set: {
                        foodName: foodName,
                        quantity: quantity,
                    },
                };

                const result = await foodsCollection.updateOne(filter, updateDoc);
                res.send(result);
        });

        // Send a ping to confirm a successful connection
        // await client.db("admin").command({ ping: 1 });
        // console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {
        // Ensures that the client will close when you finish/error
        // await client.close();
    }
}
run().catch(console.dir);


app.get('/', function (req, res) {
    res.json('this is eleven assignment')
})

app.listen(port, function () {
    console.log(`eleven assignment server is running of port ${port}`)
})