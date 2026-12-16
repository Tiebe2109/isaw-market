const bcrypt = require('bcrypt');

const password = 'admin@eco'; // your desired admin password

bcrypt.hash(password, 10, (err, hash) => {
    if(err) throw err;
    console.log('Hashed password:', hash);
});
