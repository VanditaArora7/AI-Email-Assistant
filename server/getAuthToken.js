const { google } = require("googleapis");
const readline = require("readline");
require("dotenv").config();

const SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send"
];

const clientId = process.env.GMAIL_CLIENT_ID;
const clientSecret = process.env.GMAIL_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error("Please add GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET to your .env file.");
  process.exit(1);
}

const oAuth2Client = new google.auth.OAuth2(
  clientId,
  clientSecret,
  "urn:ietf:wg:oauth:2.0:oob" // Local loopback / Out-of-band for manual copy
);

const authUrl = oAuth2Client.generateAuthUrl({
  access_type: "offline",
  scope: SCOPES,
  prompt: "consent", // Ensure we get a refresh token
});

console.log("Authorize this app by visiting this url:");
console.log(authUrl);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question("Enter the code from that page here: ", (code) => {
  rl.close();
  oAuth2Client.getToken(code, (err, token) => {
    if (err) {
      console.error("Error retrieving access token", err);
      return;
    }
    console.log("\nSuccessfully obtained tokens!");
    console.log("\n====================================");
    console.log("Add the following line to your server/.env file:");
    console.log(`GMAIL_REFRESH_TOKEN=${token.refresh_token}`);
    console.log("====================================\n");
  });
});
