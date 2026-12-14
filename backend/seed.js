// Tạo tài khoản admin đầu tiên: npm run seed
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

(async () => {
  const { MONGO_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Thiếu ADMIN_EMAIL hoặc ADMIN_PASSWORD trong .env');
  await mongoose.connect(MONGO_URI);
  if (await User.exists({ email: ADMIN_EMAIL.toLowerCase() })) {
    console.log(`Admin ${ADMIN_EMAIL} đã tồn tại`);
  } else {
    await User.create({
      name: 'Admin',
      email: ADMIN_EMAIL,
      password: await bcrypt.hash(ADMIN_PASSWORD, 10),
      role: 'admin',
    });
    console.log(`Đã tạo admin ${ADMIN_EMAIL}`);
  }
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
