require('dotenv').config();
const { fetchUnreadEmails } = require('./emailConnector');
fetchUnreadEmails().then(res => console.log("Success:", res.length)).catch(console.error);
