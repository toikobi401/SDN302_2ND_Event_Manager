require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const User = require('./models/User');
const Event = require('./models/Event');
const Registration = require('./models/Registration');

function decode(value) {
  if (Array.isArray(value)) return value.map(decode);
  if (!value || typeof value !== 'object') return value;
  if (Object.keys(value).length === 1 && value.$oid) {
    return new mongoose.Types.ObjectId(value.$oid);
  }
  if (Object.keys(value).length === 1 && value.$date) {
    return new Date(value.$date);
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, decode(item)])
  );
}

function read(name) {
  const file = path.join(__dirname, 'db', `${name}.json`);
  return decode(JSON.parse(fs.readFileSync(file, 'utf8')));
}

async function upsert(model, documents) {
  await model.bulkWrite(
    documents.map((document) => ({
      updateOne: {
        filter: { _id: document._id },
        update: { $set: document },
        upsert: true,
      },
    })),
    { ordered: false }
  );
}

async function replaceUsers(documents) {
  await User.deleteMany({ email: { $in: documents.map((document) => document.email) } });
  await User.insertMany(documents);
}

(async () => {
  if (!process.env.MONGO_URI) throw new Error('Thiếu MONGO_URI trong .env');
  await mongoose.connect(process.env.MONGO_URI);
  const users = read('users');
  await replaceUsers(users);
  await upsert(Event, read('events'));
  await upsert(Registration, read('registrations'));
  await Promise.all([User.init(), Event.init(), Registration.init()]);
  console.log('Đã nạp dữ liệu mẫu: users, events, registrations');
  await mongoose.disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await mongoose.disconnect();
  process.exit(1);
});
