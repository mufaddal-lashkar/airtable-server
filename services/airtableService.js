const axios = require('axios');

const AIRTABLE_API_URL = 'https://api.airtable.com/v0';

const getAirtableClient = (accessToken) => {
    return axios.create({
        baseURL: AIRTABLE_API_URL,
        headers: { Authorization: `Bearer ${accessToken}` }
    });
};

exports.fetchBases = async (accessToken) => {
    const response = await getAirtableClient(accessToken).get('/meta/bases');
    return response.data.bases;
};

exports.fetchTables = async (accessToken, baseId) => {
    const response = await getAirtableClient(accessToken).get(`/meta/bases/${baseId}/tables`);
    return response.data.tables;
};

exports.createRecord = async (accessToken, baseId, tableId, fields) => {
    const url = `/${baseId}/${tableId}`;
    const response = await getAirtableClient(accessToken).post(url, { fields });
    return response.data;
};

exports.fetchWebhookPayloads = async (accessToken, webhookId, cursor) => {
    const url = `/webhooks/${webhookId}/payloads${cursor ? `?cursor=${cursor}` : ''}`;
    const response = await getAirtableClient(accessToken).get(url);
    return response.data;
};

exports.refreshAccessToken = async (refreshToken) => {
    const tokenUrl = 'https://airtable.com/oauth2/v1/token';
    const encodedCredentials = Buffer.from(`${process.env.AIRTABLE_CLIENT_ID}:${process.env.AIRTABLE_CLIENT_SECRET}`).toString('base64');

    const response = await axios.post(tokenUrl, new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken
    }), {
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Authorization': `Basic ${encodedCredentials}`
        }
    });

    return response.data;
};
