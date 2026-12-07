import fs from 'fs';
import { google } from 'googleapis';

import pm2 from './../../pm2';

const googleAuth = (userToken) => {
  const OAuth2Client = google.auth.OAuth2;
  const TOKEN_PATH = 'token.json';

  const client_id = pm2.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
  const client_secret = pm2.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET;
  const redirectUris = pm2.GOOGLE_REDIRECT_URIS || process.env.GOOGLE_REDIRECT_URIS;
  const redirectUri = Array.isArray(redirectUris) ? redirectUris[0] : redirectUris?.split(',')[0];
  const oAuth2Client = new OAuth2Client(client_id, client_secret, redirectUri);

  const token = userToken || fs.readFileSync(TOKEN_PATH, 'utf8');
  // TODO: validate token with google before proceeding
  oAuth2Client.setCredentials(JSON.parse(token));
  return oAuth2Client;
};

export default googleAuth;
