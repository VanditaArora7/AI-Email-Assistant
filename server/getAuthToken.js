const { google } = require("googleapis");
const http = require("http");
const url = require("url");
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

const REDIRECT_URI = "http://localhost:3000/oauth2callback";

const oAuth2Client = new google.auth.OAuth2(
  clientId,
  clientSecret,
  REDIRECT_URI
);

const authUrl = oAuth2Client.generateAuthUrl({
  access_type: "offline",
  scope: SCOPES,
  prompt: "consent",
});

console.log("\n🔗 Open this URL in your browser to authorize:\n");
console.log(authUrl);
console.log("\n⏳ Waiting for authorization...\n");

// Start a temporary local server to capture the OAuth callback
const server = http.createServer(async (req, res) => {
  const queryParams = url.parse(req.url, true).query;
  
  if (queryParams.code) {
    try {
      const { tokens } = await oAuth2Client.getToken(queryParams.code);
      
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`
        <html><body style="font-family: system-ui; text-align: center; padding: 60px;">
          <h1>✅ Authorization Successful!</h1>
          <p>You can close this window and go back to the terminal.</p>
        </body></html>
      `);
      
      console.log("✅ Successfully obtained tokens!\n");
      console.log("====================================");
      console.log("Add the following line to your server/.env file:\n");
      console.log(`GMAIL_REFRESH_TOKEN=${tokens.refresh_token}`);
      console.log("\n====================================\n");
      
      server.close();
      process.exit(0);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Error retrieving access token");
      console.error("Error retrieving access token:", err.message);
      server.close();
      process.exit(1);
    }
  } else if (queryParams.error) {
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end("Authorization denied");
    console.error("Authorization denied:", queryParams.error);
    server.close();
    process.exit(1);
  }
});

server.listen(3000, () => {
  console.log("Local auth server listening on http://localhost:3000");
});
