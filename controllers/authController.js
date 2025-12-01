const axios = require('axios');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { refreshAccessToken } = require('../services/airtableService');

// Generate JWT Token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.SESSION_SECRET, { expiresIn: '30d' });
};

// PKCE Helpers
const base64URLEncode = (str) => {
    return str.toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
};

const sha256 = (buffer) => {
    return crypto.createHash('sha256').update(buffer).digest();
};

exports.login = (req, res) => {
    const state = crypto.randomBytes(16).toString('hex');
    const codeVerifier = base64URLEncode(crypto.randomBytes(32));
    const codeChallenge = base64URLEncode(sha256(codeVerifier));

    // Store code_verifier in a cookie to retrieve it later in callback
    res.cookie('code_verifier', codeVerifier, { httpOnly: true, maxAge: 600000 }); // 10 min exp

    const scope = 'data.records:read data.records:write schema.bases:read webhook:manage';

    const params = new URLSearchParams({
        client_id: process.env.AIRTABLE_CLIENT_ID,
        redirect_uri: process.env.AIRTABLE_REDIRECT_URI,
        response_type: 'code',
        scope: scope,
        state: state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256'
    });

    const redirectUrl = `https://airtable.com/oauth2/v1/authorize?${params.toString()}`;
    console.log('Generated Redirect URL:', redirectUrl);
    res.json({ url: redirectUrl });
};

exports.callback = async (req, res) => {
    const { code, error, error_description } = req.query;
    const codeVerifier = req.cookies.code_verifier;

    if (error) {
        return res.status(400).json({ message: `Airtable Error: ${error} - ${error_description}` });
    }

    if (!code) {
        return res.status(400).json({ message: 'Authorization code is missing' });
    }

    if (!codeVerifier) {
        return res.status(400).json({ message: 'Code verifier missing. Please try logging in again.' });
    }

    try {
        const encodedCredentials = Buffer.from(`${process.env.AIRTABLE_CLIENT_ID}:${process.env.AIRTABLE_CLIENT_SECRET}`).toString('base64');

        const tokenResponse = await axios.post('https://airtable.com/oauth2/v1/token', new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: process.env.AIRTABLE_REDIRECT_URI,
            code_verifier: codeVerifier
        }), {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Authorization': `Basic ${encodedCredentials}`
            }
        });

        const { access_token, refresh_token, expires_in } = tokenResponse.data;

        // Get User ID from Airtable
        const meResponse = await axios.get('https://api.airtable.com/v0/meta/whoami', {
            headers: { Authorization: `Bearer ${access_token}` }
        });

        const airtableUserId = meResponse.data.id;
        const email = meResponse.data.email;

        let user = await User.findOne({ airtableUserId });

        if (user) {
            user.accessToken = access_token;
            user.refreshToken = refresh_token;
            user.tokenExpiresAt = new Date(Date.now() + expires_in * 1000);
            await user.save();
        } else {
            user = await User.create({
                airtableUserId,
                email,
                accessToken: access_token,
                refreshToken: refresh_token,
                tokenExpiresAt: new Date(Date.now() + expires_in * 1000)
            });
        }

        const token = generateToken(user._id);

        // Send token in HTTP-only cookie
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
        });

        // Clear verifier cookie
        res.clearCookie('code_verifier');

        // Redirect to frontend dashboard
        res.redirect(`${process.env.FRONTEND_URL}/dashboard`);

    } catch (error) {
        console.error('Auth Error:', error.response?.data || error.message);
        res.status(500).json({ message: 'Authentication failed' });
    }
};

exports.getMe = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-accessToken -refreshToken');
        res.json(user);
    } catch (error) {
        res.status(500).json({ message: 'Server Error' });
    }
};

exports.logout = (req, res) => {
    res.clearCookie('token');
    res.json({ message: 'Logged out' });
};
