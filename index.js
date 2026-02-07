const express = require('express');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const cors = require('cors');
const dns = require('dns');

// Force DNS resolution to bypass network issues
dns.setServers(['8.8.8.8', '8.8.4.4']);

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

const uri = "mongodb+srv://robiussaniraju:EwK9QaZRsBynJfkf@cluster0.93tq9ys.mongodb.net/?appName=Cluster0";

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

// ... (DNS and Connection setup same as before)

async function run() {
  try {
    await client.connect();
    
    // DB and Collections
    const lcDataCollection = client.db("LetterCred").collection("LetterCredData");
    const transactionCollection = client.db("TransactionData").collection("Transactions");

    console.log("Connected to MongoDB successfully!");

    // 1. GET: Fetch all LC Data
    app.get('/lcdata', async (req, res) => {
      try {
        const results = await lcDataCollection.find({}).sort({ _id: -1 }).toArray();
        res.send(results);
      } catch (err) { res.status(500).send(err); }
    });

    // 2. GET: Fetch ALL Transaction Data
    // FIXED: Added try-catch and ensured the collection variable name matches
    app.get('/transactions', async (req, res) => {
      try {
        const results = await transactionCollection.find({}).sort({ createdAt: -1 }).toArray();
        res.send(results);
      } catch (err) { res.status(500).send(err); }
    });

    // 3. GET: LC History (FIXED LOGIC)
    // You must fetch from BOTH collections: LC info from one, transactions from another
    app.get('/lc-history/:id', async (req, res) => {
        const id = req.params.id;
        if (!ObjectId.isValid(id)) return res.status(400).send("Invalid ID");

        try {
            // Fetch the main LC details
            const mainLc = await lcDataCollection.findOne({ _id: new ObjectId(id) });
            
            // Fetch all sub-transactions linked to this parentLcId
            // Note: transactionCollection is used here because AddNewTransaction saves there
            const subTransactions = await transactionCollection.find({ parentLcId: id }).sort({ createdAt: 1 }).toArray();
            
            // Return combined result
            res.send({
                mainDetails: mainLc,
                history: subTransactions
            });
        } catch (err) { res.status(500).send(err); }
    });

    // 4. POST: Add New LC
    app.post('/AddAllLcData', async (req, res) => {
      const result = await lcDataCollection.insertOne({
        ...req.body,
        createdAt: new Date()
      });
      res.send(result);
    });

    // 5. POST: New Transaction (Saves to 'Transactions' collection)
    app.post('/AddNewTransaction', async (req, res) => {
        try {
            const result = await transactionCollection.insertOne({
                ...req.body,
                createdAt: new Date()
            });
            res.status(201).send({ success: true, insertedId: result.insertedId });
        } catch (error) { res.status(500).send({ error: error.message }); }
    });

    // 6. DELETE: LC Record
    app.delete('/lcdata/:id', async (req, res) => {
        const query = { _id: new ObjectId(req.params.id) };
        const result = await lcDataCollection.deleteOne(query);
        res.send({ success: result.deletedCount === 1 });
    });

    await client.db("admin").command({ ping: 1 });
  } catch (error) { console.error(error); }
}
run().catch(console.dir);


app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
